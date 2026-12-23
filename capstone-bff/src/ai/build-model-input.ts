import { payloadContainsDeniedKey, stripDeniedFields } from './deny-list.js';

export interface AnalysisModelInput {
  leadId: string;
  lead: Record<string, unknown>;
  activities: Record<string, unknown>[];
  missing: string[];
}

/**
 * Build Bedrock-bound JSON: this lead + its activities only, deny-list applied (R22).
 */
export function buildModelInput(
  leadId: string,
  lead: Record<string, unknown> | null | undefined,
  activities: Record<string, unknown>[] | null | undefined,
): AnalysisModelInput {
  const missing: string[] = [];
  if (!lead) {
    missing.push('lead');
  }
  if (!activities) {
    missing.push('activities');
  }

  const strippedLead = lead
    ? (stripDeniedFields(lead) as Record<string, unknown>)
    : {};
  const strippedActivities = (activities ?? []).map(
    (a) => stripDeniedFields(a) as Record<string, unknown>,
  );

  const payload: AnalysisModelInput = {
    leadId,
    lead: strippedLead,
    activities: strippedActivities,
    missing,
  };

  if (payloadContainsDeniedKey(payload)) {
    throw new Error('Deny-list strip failed: denied keys remain in model input');
  }

  return payload;
}
