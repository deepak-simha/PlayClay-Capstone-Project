import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { LeadDetailFacade } from '../../../core/api/lead-detail.facade';
import { PlayClayActivity } from '../../../core/models/activity.model';
import { lastActivity, parseActivityInstant } from '../../../core/models/activity.helpers';
import { PlayClayLead, displayOrBlank } from '../../../core/models/lead.model';
import { ActivityAnalysisService } from './activity-analysis.service';
import { AnalysisAiClient } from './analysis-ai.client';
import { AiSummaryService } from './ai-summary.service';
import { AnalysisCacheService } from './analysis-cache.service';
import { AnalysisCacheEntry, AnalysisLoadResult } from './analysis-cache.types';
import { FitService } from './fit.service';
import {
  AiSummaryResult,
  NextActionResult,
  RisksGapsResult,
} from './grounded.types';
import { NextActionService } from './next-action.service';
import { RisksGapsService } from './risks-gaps.service';
import { SnapshotService } from './snapshot.service';
import { DuplicateCheckService } from './duplicate-check.service';

/**
 * Orchestrates rule sections + AI (BFF Bedrock when enabled) and browser cache.
 * When AI is enabled, failed AI sections show unavailable — they do NOT fall back
 * to local rule mocks (would pretend non-AI output is AI).
 */
@Injectable({ providedIn: 'root' })
export class AnalysisFacadeService {
  private readonly detail = inject(LeadDetailFacade);
  private readonly cache = inject(AnalysisCacheService);
  private readonly snapshotService = inject(SnapshotService);
  private readonly fitService = inject(FitService);
  private readonly activityService = inject(ActivityAnalysisService);
  private readonly summaryService = inject(AiSummaryService);
  private readonly risksService = inject(RisksGapsService);
  private readonly nextActionService = inject(NextActionService);
  private readonly aiClient = inject(AnalysisAiClient);
  private readonly duplicates = inject(DuplicateCheckService);

  load(leadId: string): Observable<AnalysisLoadResult> {
    return this.detail.load(leadId).pipe(
      switchMap((detail) => {
        const marker = this.buildMarker(detail.lead, detail.activities);
        const cached = this.cache.get(leadId);
        if (cached && this.cache.isFresh(cached, marker)) {
          return of({ fromCache: true, entry: cached });
        }
        return this.computeAndStore(
          leadId,
          detail.lead,
          detail.activities,
          detail.activityError,
          marker,
        );
      }),
    );
  }

  refresh(leadId: string): Observable<AnalysisLoadResult> {
    this.cache.clear(leadId);
    return this.load(leadId);
  }

  buildMarker(lead: PlayClayLead, activities: PlayClayActivity[]): string {
    const last = lastActivity(activities);
    const lastMs = last ? parseActivityInstant(last) : null;
    const lastTs = lastMs != null ? String(lastMs) : '';
    const leadTs = String(lead.created_date ?? '');
    return `${leadTs}|${activities.length}|${lastTs}`;
  }

  private computeAndStore(
    leadId: string,
    lead: PlayClayLead,
    activities: PlayClayActivity[],
    activityError: string | null,
    marker: string,
  ): Observable<AnalysisLoadResult> {
    const snapshot = this.snapshotService.compute(lead);
    const fit = this.fitService.compute(lead);
    const activity = this.activityService.compute(activities, lead.created_date);

    return this.loadAiSections(
      leadId,
      lead,
      activities,
      activityError,
      missingFieldFacts(lead, snapshot),
    ).pipe(
      map(({ summary, risks, nextAction }) => {
        const entry: AnalysisCacheEntry = {
          leadId,
          generatedAt: new Date().toISOString(),
          icpRulesVersion: this.fitService.rulesVersion,
          leadUpdatedMarker: marker,
          lead,
          activities,
          activityError,
          snapshot,
          fit,
          activity,
          summary,
          risks,
          nextAction,
        };
        // Do not cache unavailable AI sections — next open retries Bedrock.
        const aiUnavailable = [summary, risks, nextAction].some(
          (s) => s.unavailableMessage !== undefined,
        );
        if (!aiUnavailable) {
          this.cache.set(entry);
        }
        return { fromCache: false, entry };
      }),
    );
  }

  private loadAiSections(
    leadId: string,
    lead: PlayClayLead,
    activities: PlayClayActivity[],
    activityError: string | null,
    missingFacts: { missingFields: string[]; missingFieldKeys: string[] },
  ): Observable<{
    summary: AiSummaryResult;
    risks: RisksGapsResult;
    nextAction: NextActionResult;
  }> {
    if (!environment.enableAnalysisAi) {
      return this.risksService.compute(lead, activities).pipe(
        map((risks) => ({
          summary: this.summaryService.compute(lead, activities),
          risks,
          nextAction: this.nextActionService.compute(lead, activities),
        })),
      );
    }

    // Failed activity fetch: omit activities so the BFF records them as missing (R22.AC3).
    // A successful empty list stays [] and means "no activity yet".
    const body = activityError ? { leadId, lead } : { leadId, lead, activities };

    return this.duplicates.check(lead).pipe(
      switchMap((dup) =>
        forkJoin({
          summary: this.aiClient.summary(body),
          risks: this.aiClient.risks({
            ...body,
            options: {
              computedHints: {
                isDuplicateFlag: dup.isDuplicateFlag,
                possibleDuplicate: dup.possibleDuplicate,
                matchedLeadIds: dup.matchedLeadIds,
                duplicateSourceFields: dup.sourceRefs,
                missingFields: missingFacts.missingFields,
                missingFieldKeys: missingFacts.missingFieldKeys,
              },
            },
          }),
          nextAction: this.aiClient.nextAction(body),
        }),
      ),
    ).pipe(
      map(({ summary, risks, nextAction }) => ({
        summary:
          summary.status === 'ok'
            ? summary.data
            : {
                enoughData: false,
                statements: [],
                wordCount: 0,
                unavailableMessage:
                  summary.message ||
                  'AI analysis is temporarily unavailable. Please try again later.',
              },
        risks:
          risks.status === 'ok'
            ? risks.data
            : {
                risks: [],
                noneFound: false,
                unavailableMessage:
                  risks.message ||
                  'AI analysis is temporarily unavailable. Please try again later.',
              },
        nextAction:
          nextAction.status === 'ok'
            ? nextAction.data
            : {
                enoughData: false,
                actionId: null,
                actionLabel: null,
                reason: null,
                unavailableMessage:
                  nextAction.message ||
                  'AI analysis is temporarily unavailable. Please try again later.',
              },
      })),
    );
  }
}

/** Field names only — values stay deny-listed (DEF-012 / R22). */
function missingFieldFacts(
  lead: PlayClayLead,
  snapshot: { missingFields: string[]; fields: Array<{ present: boolean; keys: string[] }> },
): { missingFields: string[]; missingFieldKeys: string[] } {
  const missingFields = [...snapshot.missingFields];
  const missingFieldKeys = (snapshot.fields ?? [])
    .filter((f) => !f.present)
    .flatMap((f) => f.keys);
  if (!displayOrBlank(lead.phone) && !missingFields.includes('Phone')) {
    missingFields.push('Phone');
    missingFieldKeys.push('phone');
  }
  return { missingFields, missingFieldKeys };
}
