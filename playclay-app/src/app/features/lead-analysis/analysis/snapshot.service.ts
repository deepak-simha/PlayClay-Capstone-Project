import { Injectable } from '@angular/core';
import completenessConfig from '../../../../assets/config/completeness-fields.json';
import {
  PlayClayLead,
  displayOrBlank,
  leadEnquirySource,
  leadOwnerDisplay,
} from '../../../core/models/lead.model';

export interface CompletenessFieldResult {
  label: string;
  present: boolean;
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
      return { label: field.label, present };
    });
    const filled = fields.filter((f) => f.present).length;
    const completenessPercent = Math.round((filled / fields.length) * 100);
    const owner = leadOwnerDisplay(lead);
    const created = String(lead.created_date ?? '').trim();
    const createdMs = created ? Date.parse(created) : NaN;
    const leadAgeDays = Number.isNaN(createdMs)
      ? null
      : Math.max(0, Math.floor((Date.now() - createdMs) / (24 * 60 * 60 * 1000)));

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
