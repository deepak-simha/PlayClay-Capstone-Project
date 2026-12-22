import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import analysisDefaults from '../../../../assets/config/analysis-defaults.json';
import { PlayClayActivity } from '../../../core/models/activity.model';
import {
  PlayClayLead,
  leadOwnerDisplay,
} from '../../../core/models/lead.model';
import { lastActivity } from '../../../core/models/activity.helpers';
import { parseActivityUtcInstant, utcCalendarDayDiff } from '../../../core/models/utc-calendar';
import { SnapshotService } from './snapshot.service';
import { DuplicateCheckService } from './duplicate-check.service';
import { RiskItem, RisksGapsResult } from './grounded.types';

@Injectable({ providedIn: 'root' })
export class RisksGapsService {
  private readonly snapshot = inject(SnapshotService);
  private readonly duplicates = inject(DuplicateCheckService);
  private readonly stallDays = analysisDefaults.stalledEngagementDays;

  compute(lead: PlayClayLead, activities: PlayClayActivity[]): Observable<RisksGapsResult> {
    return this.duplicates.check(lead).pipe(
      map((dup) => {
        const risks: RiskItem[] = [];
        const snap = this.snapshot.compute(lead);

        for (const field of snap.missingFields) {
          risks.push({
            id: `missing-${field}`,
            text: `Missing data: ${field}.`,
            sourceRefs: [field],
          });
        }

        if (snap.ownerMissing || !leadOwnerDisplay(lead)) {
          risks.push({
            id: 'no-owner',
            text: 'No owner is assigned on this lead.',
            sourceRefs: ['owner'],
          });
        }

        if (activities.length > 0) {
          const recent = lastActivity(activities);
          const recentMs = recent ? parseActivityUtcInstant(recent) : null;
          if (recentMs) {
            const days = utcCalendarDayDiff(recentMs, Date.now());
            if (days >= this.stallDays) {
              risks.push({
                id: 'stalled',
                text: `Stalled engagement: no activity for ${days} days (threshold ${this.stallDays}).`,
                sourceRefs: ['start_date', 'activity_type'],
              });
            }
          }
        }

        if (dup.isDuplicateFlag) {
          risks.push({
            id: 'duplicate-flag',
            text: 'PlayClay marks this lead as a duplicate.',
            sourceRefs: ['is_duplicate'],
          });
        } else if (dup.possibleDuplicate) {
          risks.push({
            id: 'possible-duplicate',
            text: `Possible duplicate: another organisation lead matches on email and phone${
              dup.matchedLeadIds.length ? ` (${dup.matchedLeadIds.length} match)` : ''
            }.`,
            sourceRefs: dup.sourceRefs,
          });
        }

        return {
          risks,
          noneFound: risks.length === 0,
        };
      }),
    );
  }
}
