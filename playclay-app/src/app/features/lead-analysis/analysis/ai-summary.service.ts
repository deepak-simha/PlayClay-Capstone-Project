import { Injectable, inject } from '@angular/core';
import analysisDefaults from '../../../../assets/config/analysis-defaults.json';
import {
  PlayClayLead,
  displayOrBlank,
  leadDisplayName,
  leadEnquirySource,
  leadOwnerDisplay,
} from '../../../core/models/lead.model';
import { PlayClayActivity, activityType } from '../../../core/models/activity.model';
import { lastActivity } from '../../../core/models/activity.helpers';
import { AiSummaryResult, GroundedStatement } from './grounded.types';

/**
 * Grounded summary from lead/activity facts (T17).
 * Used as Bedrock mock when Cognito pool is unavailable (T15 note).
 */
@Injectable({ providedIn: 'root' })
export class AiSummaryService {
  private readonly maxWords = analysisDefaults.aiSummaryMaxWords;

  compute(lead: PlayClayLead, activities: PlayClayActivity[]): AiSummaryResult {
    const statements: GroundedStatement[] = [];
    const name = leadDisplayName(lead);
    const status = displayOrBlank(lead.lead_status);
    const company = displayOrBlank(lead.company);
    const source = leadEnquirySource(lead);
    const owner = leadOwnerDisplay(lead);
    const rating = displayOrBlank(lead.rating);

    if (name && status) {
      statements.push({
        text: `${name} is currently marked ${status}.`,
        sourceRefs: ['lead_name', 'lead_status'],
      });
    }
    if (company) {
      statements.push({
        text: `The lead is associated with ${company}.`,
        sourceRefs: ['company'],
      });
    }
    if (source) {
      statements.push({
        text: `Enquiry source is recorded as ${source}.`,
        sourceRefs: lead.enquiry_source ? ['enquiry_source'] : ['lead_source'],
      });
    }
    if (owner) {
      statements.push({
        text: `Owner on record is ${owner}.`,
        sourceRefs: ['owner'],
      });
    }
    if (rating) {
      statements.push({
        text: `Lead rating is ${rating}.`,
        sourceRefs: ['rating'],
      });
    }

    const recent = lastActivity(activities);
    if (recent) {
      const type = activityType(recent) || 'Activity';
      const desc = displayOrBlank(recent.description);
      statements.push({
        text: desc
          ? `Most recent activity is a ${type}: ${desc}.`
          : `Most recent activity is a ${type}.`,
        sourceRefs: ['activity_type', 'description', 'start_date'],
      });
    } else if (activities.length === 0 && (name || status || company)) {
      statements.push({
        text: 'No activity records are available for this lead yet.',
        sourceRefs: ['activities'],
      });
    }

    const enoughData = statements.length >= 2;
    if (!enoughData) {
      return { enoughData: false, statements: [], wordCount: 0 };
    }

    const trimmed = this.enforceWordLimit(statements);
    const wordCount = trimmed
      .map((s) => s.text)
      .join(' ')
      .split(/\s+/)
      .filter(Boolean).length;

    return { enoughData: true, statements: trimmed, wordCount };
  }

  private enforceWordLimit(statements: GroundedStatement[]): GroundedStatement[] {
    const kept: GroundedStatement[] = [];
    let words = 0;
    for (const statement of statements) {
      const count = statement.text.split(/\s+/).filter(Boolean).length;
      if (words + count > this.maxWords) {
        break;
      }
      kept.push(statement);
      words += count;
    }
    return kept;
  }
}
