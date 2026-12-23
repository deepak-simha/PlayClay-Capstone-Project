import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { LeadDetailFacade } from '../../../core/api/lead-detail.facade';
import { ActivityAnalysisService } from './activity-analysis.service';
import { AnalysisAiClient } from './analysis-ai.client';
import { AiSummaryService } from './ai-summary.service';
import { AnalysisCacheService } from './analysis-cache.service';
import { AnalysisFacadeService } from './analysis-facade.service';
import { FitService } from './fit.service';
import { NextActionService } from './next-action.service';
import { RisksGapsService } from './risks-gaps.service';
import { SnapshotService } from './snapshot.service';
import { DuplicateCheckService } from './duplicate-check.service';

describe('AnalysisFacadeService', () => {
  let facade: AnalysisFacadeService;
  let detail: jasmine.SpyObj<LeadDetailFacade>;
  let cache: jasmine.SpyObj<AnalysisCacheService>;
  let aiClient: jasmine.SpyObj<AnalysisAiClient>;
  let duplicates: jasmine.SpyObj<DuplicateCheckService>;

  const lead = {
    _id: 'L1',
    lead_name: 'Sam',
    created_date: '2026-12-15T15:18:33.597Z',
  };

  beforeEach(() => {
    detail = jasmine.createSpyObj('LeadDetailFacade', ['load']);
    cache = jasmine.createSpyObj('AnalysisCacheService', ['get', 'set', 'clear', 'isFresh']);
    aiClient = jasmine.createSpyObj('AnalysisAiClient', ['summary', 'risks', 'nextAction']);
    duplicates = jasmine.createSpyObj('DuplicateCheckService', ['check']);
    duplicates.check.and.returnValue(
      of({
        isDuplicateFlag: false,
        possibleDuplicate: false,
        matchedLeadIds: [],
        sourceRefs: [],
      }),
    );
    const snapshot = jasmine.createSpyObj('SnapshotService', ['compute']);
    snapshot.compute.and.returnValue({
      status: 'New',
      source: '',
      owner: '',
      ownerMissing: true,
      leadAgeDays: 1,
      completenessPercent: 0,
      missingFields: [],
      fields: [],
    });
    const fit = jasmine.createSpyObj('FitService', ['compute'], { rulesVersion: '1.0' });
    fit.compute.and.returnValue({
      version: '1.0',
      scorePercent: null,
      band: 'Not enough data',
      criteria: [],
      unavailable: [],
    });
    const activity = jasmine.createSpyObj('ActivityAnalysisService', ['compute']);
    activity.compute.and.returnValue({
      empty: true,
      timeline: [],
      trends: [],
    });
    const summary = jasmine.createSpyObj('AiSummaryService', ['compute']);
    summary.compute.and.returnValue({ enoughData: false, statements: [], wordCount: 0 });
    const risks = jasmine.createSpyObj('RisksGapsService', ['compute']);
    risks.compute.and.returnValue(of({ risks: [], noneFound: true }));
    const next = jasmine.createSpyObj('NextActionService', ['compute']);
    next.compute.and.returnValue({
      enoughData: false,
      actionId: null,
      actionLabel: null,
      reason: null,
    });

    detail.load.and.returnValue(of({ lead, activities: [], activityError: null }));
    cache.get.and.returnValue(null);
    cache.isFresh.and.returnValue(false);
    aiClient.summary.and.returnValue(
      of({
        status: 'ok',
        data: {
          enoughData: true,
          statements: [{ text: 'Sam is New.', sourceRefs: ['lead_status'] }],
          wordCount: 3,
        },
      }),
    );
    aiClient.risks.and.returnValue(of({ status: 'ok', data: { risks: [], noneFound: true } }));
    aiClient.nextAction.and.returnValue(
      of({
        status: 'ok',
        data: {
          enoughData: true,
          actionId: 'schedule_first_call',
          actionLabel: 'Schedule first call',
          reason: { text: 'New lead.', sourceRefs: ['lead_status'] },
        },
      }),
    );

    TestBed.configureTestingModule({
      providers: [
        AnalysisFacadeService,
        { provide: LeadDetailFacade, useValue: detail },
        { provide: AnalysisCacheService, useValue: cache },
        { provide: SnapshotService, useValue: snapshot },
        { provide: FitService, useValue: fit },
        { provide: ActivityAnalysisService, useValue: activity },
        { provide: AiSummaryService, useValue: summary },
        { provide: RisksGapsService, useValue: risks },
        { provide: NextActionService, useValue: next },
        { provide: AnalysisAiClient, useValue: aiClient },
        { provide: DuplicateCheckService, useValue: duplicates },
      ],
    });
    facade = TestBed.inject(AnalysisFacadeService);
  });

  it('computes and caches on miss', () => {
    let fromCache = true;
    facade.load('L1').subscribe((r) => (fromCache = r.fromCache));
    expect(fromCache).toBeFalse();
    expect(cache.set).toHaveBeenCalled();
    const stored = cache.set.calls.mostRecent().args[0];
    expect(stored.icpRulesVersion).toBe('1.0');
    expect(Object.prototype.hasOwnProperty.call(stored, 'modelId')).toBeFalse();
  });

  it('marks failed AI sections as unavailable and does not cache them', () => {
    const failed = of({ status: 'unavailable' as const, message: 'Try again later.' });
    aiClient.summary.and.returnValue(failed);
    aiClient.risks.and.returnValue(failed);
    aiClient.nextAction.and.returnValue(failed);

    let messages: Array<string | undefined> = [];
    facade.load('L1').subscribe(({ entry }) => {
      messages = [entry.summary, entry.risks, entry.nextAction].map(
        (x) => x.unavailableMessage,
      );
    });

    expect(messages).toEqual(['Try again later.', 'Try again later.', 'Try again later.']);
    expect(cache.set).not.toHaveBeenCalled();
  });

  it('returns warm cache immediately without recomputing sections', () => {
    const entry = {
      leadId: 'L1',
      generatedAt: new Date().toISOString(),
      icpRulesVersion: '1.0',
      leadUpdatedMarker: facade.buildMarker(lead, []),
      lead,
      activities: [],
      activityError: null,
      snapshot: {} as never,
      fit: {} as never,
      activity: {} as never,
      summary: {} as never,
      risks: {} as never,
      nextAction: {} as never,
    };
    cache.get.and.returnValue(entry);
    cache.isFresh.and.returnValue(true);

    let fromCache = false;
    facade.load('L1').subscribe((r) => (fromCache = r.fromCache));
    expect(fromCache).toBeTrue();
    expect(cache.set).not.toHaveBeenCalled();
    expect(aiClient.summary).not.toHaveBeenCalled();
  });

  it('isolates AI section failure: other AI sections still return (R21.AC2)', () => {
    aiClient.summary.and.returnValue(
      of({ status: 'unavailable' as const, message: 'Summary down' }),
    );

    let entry: {
      summary: { unavailableMessage?: string; enoughData?: boolean };
      risks: { noneFound?: boolean; unavailableMessage?: string };
      nextAction: { enoughData?: boolean; unavailableMessage?: string };
      snapshot: unknown;
    } | null = null;
    facade.load('L1').subscribe((r) => (entry = r.entry));

    expect(entry!.summary.unavailableMessage).toBe('Summary down');
    expect(entry!.risks.noneFound).toBeTrue();
    expect(entry!.nextAction.enoughData).toBeTrue();
    expect(entry!.snapshot).toBeTruthy();
    expect(cache.set).not.toHaveBeenCalled();
  });

  it('omits activities from the AI request when the activity fetch failed (R22.AC3)', () => {
    detail.load.and.returnValue(
      of({ lead, activities: [], activityError: 'Activities unavailable' }),
    );

    facade.load('L1').subscribe();

    expect(aiClient.summary).toHaveBeenCalledWith({ leadId: 'L1', lead });
    expect(aiClient.risks).toHaveBeenCalledWith(
      jasmine.objectContaining({ leadId: 'L1', lead }),
    );
    expect(aiClient.nextAction).toHaveBeenCalledWith({ leadId: 'L1', lead });
  });

  it('sends a retrieved empty activity list when the activity fetch succeeded', () => {
    facade.load('L1').subscribe();
    expect(aiClient.summary).toHaveBeenCalledWith({ leadId: 'L1', lead, activities: [] });
  });

  it('passes computed duplicate facts to the AI risks route (DEF-007 / R17.AC4)', () => {
    duplicates.check.and.returnValue(
      of({
        isDuplicateFlag: false,
        possibleDuplicate: true,
        matchedLeadIds: ['L2'],
        sourceRefs: ['email', 'phone'],
      }),
    );

    facade.load('L1').subscribe();

    expect(duplicates.check).toHaveBeenCalledWith(lead);
    expect(aiClient.risks).toHaveBeenCalledWith({
      leadId: 'L1',
      lead,
      activities: [],
      options: {
        computedHints: {
          isDuplicateFlag: false,
          possibleDuplicate: true,
          matchedLeadIds: ['L2'],
          duplicateSourceFields: ['email', 'phone'],
          missingFields: ['Phone'],
          missingFieldKeys: ['phone'],
        },
      },
    });
    const risksBody = aiClient.risks.calls.mostRecent().args[0] as {
      lead: { email?: string; phone?: string };
    };
    expect(risksBody.lead.email).toBeUndefined();
    expect(risksBody.lead.phone).toBeUndefined();
  });

  it('passes missing-field names to the AI risks route (DEF-012 / R17.AC1)', () => {
    const snapshot = TestBed.inject(SnapshotService) as jasmine.SpyObj<SnapshotService>;
    snapshot.compute.and.returnValue({
      status: 'New',
      source: '',
      owner: '',
      ownerMissing: true,
      leadAgeDays: 1,
      completenessPercent: 20,
      missingFields: ['Email', 'Rating'],
      fields: [
        { label: 'Email', present: false, keys: ['email'] },
        { label: 'Enquiry Source', present: true, keys: ['enquiry_source', 'lead_source'] },
        { label: 'Rating', present: false, keys: ['rating'] },
        { label: 'Company Name', present: true, keys: ['company'] },
        { label: 'Status', present: true, keys: ['lead_status'] },
      ],
    });

    facade.load('L1').subscribe();

    expect(aiClient.risks).toHaveBeenCalledWith(
      jasmine.objectContaining({
        options: {
          computedHints: jasmine.objectContaining({
            missingFields: ['Email', 'Rating', 'Phone'],
            missingFieldKeys: ['email', 'rating', 'phone'],
          }),
        },
      }),
    );
    const risksBody = aiClient.risks.calls.mostRecent().args[0] as unknown as {
      options: { computedHints: Record<string, unknown> };
    };
    expect(JSON.stringify(risksBody.options.computedHints)).not.toContain('@');
  });

  it('refreshes when cache is stale (NFR2 / T21)', () => {
    const stale = {
      leadId: 'L1',
      generatedAt: new Date(Date.now() - 16 * 60 * 1000).toISOString(),
      icpRulesVersion: '1.0',
      leadUpdatedMarker: facade.buildMarker(lead, []),
      lead,
      activities: [],
      activityError: null,
      snapshot: {} as never,
      fit: {} as never,
      activity: {} as never,
      summary: {} as never,
      risks: {} as never,
      nextAction: {} as never,
    };
    cache.get.and.returnValue(stale);
    cache.isFresh.and.returnValue(false);

    let fromCache = true;
    facade.load('L1').subscribe((r) => (fromCache = r.fromCache));
    expect(fromCache).toBeFalse();
    expect(aiClient.summary).toHaveBeenCalled();
    expect(cache.set).toHaveBeenCalled();
  });
});
