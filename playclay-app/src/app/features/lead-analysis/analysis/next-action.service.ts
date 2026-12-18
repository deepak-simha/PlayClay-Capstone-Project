import { Injectable, inject } from '@angular/core';
import nextActions from '../../../../assets/config/next-actions.json';
import { PlayClayActivity } from '../../../core/models/activity.model';
import {
  PlayClayLead,
  displayOrBlank,
  leadDisplayName,
} from '../../../core/models/lead.model';
import { SnapshotService } from './snapshot.service';
import { NextActionResult } from './grounded.types';

@Injectable({ providedIn: 'root' })
export class NextActionService {
  private readonly snapshot = inject(SnapshotService);

  compute(lead: PlayClayLead, activities: PlayClayActivity[]): NextActionResult {
    const name = leadDisplayName(lead);
    const status = displayOrBlank(lead.lead_status);
    if (!name && !status) {
      return { enoughData: false, actionId: null, actionLabel: null, reason: null };
    }

    const snap = this.snapshot.compute(lead);
    const rating = displayOrBlank(lead.rating).toLowerCase();
    let actionId = 'schedule_first_call';
    let reasonText = 'Status and lead identity are present, so a first call is the next preparation step.';
    let sourceRefs = ['lead_status', 'lead_name'];

    if (snap.missingFields.length >= 3) {
      actionId = 'qualify_gather_fields';
      reasonText = `Several completeness fields are missing (${snap.missingFields.slice(0, 3).join(', ')}).`;
      sourceRefs = snap.missingFields.slice(0, 3);
    } else if (rating === 'cold') {
      actionId = 'mark_low_priority_nurture';
      reasonText = 'Lead rating is Cold, so a low-priority nurture path fits the data.';
      sourceRefs = ['rating'];
    } else if (activities.length > 0) {
      actionId = 'send_follow_up_email';
      reasonText = 'Activity already exists on this lead, so a follow-up email category is suggested.';
      sourceRefs = ['activities'];
    } else if (status.toLowerCase() === 'new' || status.toLowerCase() === 'open') {
      actionId = 'schedule_first_call';
      reasonText = `Lead status is ${status} with no activity yet, so schedule a first call.`;
      sourceRefs = ['lead_status', 'activities'];
    }

    const action = nextActions.actions.find((a) => a.id === actionId);
    return {
      enoughData: true,
      actionId,
      actionLabel: action?.label ?? actionId,
      reason: { text: reasonText, sourceRefs },
    };
  }
}
