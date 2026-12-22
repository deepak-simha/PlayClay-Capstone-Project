import { Injectable } from '@angular/core';
import completenessConfig from '../../../../assets/config/completeness-fields.json';
import {
  PlayClayLead,
  displayOrBlank,
  leadEnquirySource,
  leadOwnerDisplay,
} from '../../../core/models/lead.model';
import { parseUtcInstant, utcCalendarDaysAgo } from '../../../core/models/utc-calendar';

export interface CompletenessFieldResult {
  label: string;
  present: boolean;
  keys: string[];
}

export interface SnapshotResult {
  status: string;
  source: string;
  owner: string;
  ownerMissing: boolean;
  leadAgeDays: number | null;
  completenessPercent: number;
  missingFields: string[];
  fields: CompletenessFieldResult[];
}

@Injectable({ providedIn: 'root' })
export class SnapshotService {
  compute(lead: PlayClayLead): SnapshotResult {
    const fields: CompletenessFieldResult[] = completenessConfig.fields.map((field) => {
      const present = field.keys.some((key) => displayOrBlank(lead[key]).length > 0);
      return { label: field.label, present, keys: field.keys };
    });
    const filled = fields.filter((f) => f.present).length;
    const completenessPercent = Math.round((filled / fields.length) * 100);
    const owner = leadOwnerDisplay(lead);
    const createdMs = parseUtcInstant(lead.created_date);
    const leadAgeDays = createdMs === null ? null : utcCalendarDaysAgo(createdMs);

    return {
      status: displayOrBlank(lead.lead_status),
      source: leadEnquirySource(lead),
      owner,
      ownerMissing: !owner,
      leadAgeDays,
      completenessPercent,
      missingFields: fields.filter((f) => !f.present).map((f) => f.label),
      fields,
    };
  }
}
