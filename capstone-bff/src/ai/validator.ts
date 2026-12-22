import { allowedActionIds, labelForActionId } from './allowed-action-ids.js';

export const MAX_SUMMARY_WORDS = 120;

export interface GroundedStatement {
  text: string;
  sourceRefs: string[];
}

export interface ValidatedSummary {
  enoughData: boolean;
  statements: GroundedStatement[];
  wordCount: number;
}

export interface ValidatedRisk {
  id: string;
  text: string;
  sourceRefs: string[];
}

export interface ValidatedRisks {
  risks: ValidatedRisk[];
  noneFound: boolean;
}

export interface ValidatedNextAction {
  enoughData: boolean;
  actionId: string | null;
  actionLabel: string | null;
  reason: GroundedStatement | null;
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

/** Collect field keys present in model input for grounding checks. */
export function collectSourceKeys(modelInput: unknown): Set<string> {
  const keys = new Set<string>(['activities', 'lead', 'leadId']);
  walk(modelInput, keys);
  return keys;
}

function walk(value: unknown, keys: Set<string>): void {
  if (value === null || value === undefined) {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      walk(item, keys);
    }
    return;
  }
  if (typeof value === 'object') {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      keys.add(key);
      walk(child, keys);
    }
  }
}

/** Normalize model-invented refs like `lead.lead_status` → `lead_status`. */
export function normalizeSourceRef(ref: string): string {
  let r = ref.trim();
  if (!r) {
    return r;
  }
  r = r.replace(/^(lead|activity|activities)\./i, '');
  r = r.replace(/^records\[\d+\]\./i, '');
  return r;
}

function resolveAllowedRef(ref: string, allowed: Set<string>): string | null {
  const candidates = [
    ref,
    normalizeSourceRef(ref),
    ref.toLowerCase(),
    normalizeSourceRef(ref).toLowerCase(),
  ];
  for (const c of candidates) {
    if (allowed.has(c)) {
      return c;
    }
  }
  for (const c of candidates) {
    const hit = [...allowed].find((k) => k.toLowerCase() === c.toLowerCase());
    if (hit) {
      return hit;
    }
  }
  return null;
}

/**
 * Keep only sourceRefs that resolve against the payload.
 * Returns null when no valid refs remain (caller drops the claim — P6 / R-AI5).
 */
export function filterSourceRefs(
  refs: unknown,
  allowed: Set<string>,
): string[] | null {
  if (!Array.isArray(refs) || refs.length === 0) {
    return null;
  }
  const out: string[] = [];
  for (const ref of refs) {
    if (typeof ref !== 'string' || !ref.trim()) {
      continue;
    }
    const resolved = resolveAllowedRef(ref.trim(), allowed);
    if (resolved && !out.includes(resolved)) {
      out.push(resolved);
    }
  }
  return out.length > 0 ? out : null;
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export function parseJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)```$/i);
  const body = fenced ? fenced[1].trim() : trimmed;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  const slice = start >= 0 && end > start ? body.slice(start, end + 1) : body;
  try {
    return JSON.parse(slice);
  } catch {
    throw new ValidationError('Model output is not valid JSON');
  }
}

/**
 * Summary: soft-drop unlinked statements; hard-fail if total words of kept
 * statements exceed 120 (no truncate — avoids misleading UI).
 */
export function validateSummary(
  raw: unknown,
  allowedKeys: Set<string>,
): ValidatedSummary {
  if (!raw || typeof raw !== 'object') {
    throw new ValidationError('Summary payload must be an object');
  }
  const obj = raw as Record<string, unknown>;
  const enoughData = Boolean(obj.enoughData);
  if (!enoughData) {
    return { enoughData: false, statements: [], wordCount: 0 };
  }
  if (!Array.isArray(obj.statements)) {
    throw new ValidationError('Summary statements must be an array');
  }
  const statements: GroundedStatement[] = [];
  for (const item of obj.statements) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const s = item as Record<string, unknown>;
    if (typeof s.text !== 'string' || !s.text.trim()) {
      continue;
    }
    const refs = filterSourceRefs(s.sourceRefs, allowedKeys);
    if (!refs) {
      continue;
    }
    statements.push({ text: s.text.trim(), sourceRefs: refs });
  }
  if (statements.length === 0) {
    return { enoughData: false, statements: [], wordCount: 0 };
  }
  const words = statements.reduce((sum, s) => sum + wordCount(s.text), 0);
  if (words > MAX_SUMMARY_WORDS) {
    throw new ValidationError(
      `Summary exceeds ${MAX_SUMMARY_WORDS} words (${words})`,
    );
  }
  return { enoughData: true, statements, wordCount: words };
}

/** Risks: soft-drop unlinked items; empty list → noneFound. */
export function validateRisks(
  raw: unknown,
  allowedKeys: Set<string>,
): ValidatedRisks {
  if (!raw || typeof raw !== 'object') {
    throw new ValidationError('Risks payload must be an object');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.risks)) {
    throw new ValidationError('risks must be an array');
  }
  const risks: ValidatedRisk[] = [];
  for (const item of obj.risks) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const r = item as Record<string, unknown>;
    if (typeof r.text !== 'string' || !r.text.trim()) {
      continue;
    }
    const refs = filterSourceRefs(r.sourceRefs, allowedKeys);
    if (!refs) {
      continue;
    }
    risks.push({
      id: typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `risk-${risks.length + 1}`,
      text: r.text.trim(),
      sourceRefs: refs,
    });
  }
  return { risks, noneFound: risks.length === 0 };
}

/** Map common model aliases to Q4 action ids only. */
function normalizeActionId(raw: string): string | null {
  const id = raw.trim();
  if (allowedActionIds().has(id)) {
    return id;
  }
  const lower = id.toLowerCase().replace(/[\s-]+/g, '_');
  const aliases: Record<string, string> = {
    schedule_first_call: 'schedule_first_call',
    first_call: 'schedule_first_call',
    send_follow_up_email: 'send_follow_up_email',
    follow_up_email: 'send_follow_up_email',
    followup_email: 'send_follow_up_email',
    qualify_gather_fields: 'qualify_gather_fields',
    gather_fields: 'qualify_gather_fields',
    mark_low_priority_nurture: 'mark_low_priority_nurture',
    low_priority: 'mark_low_priority_nurture',
    nurture: 'mark_low_priority_nurture',
  };
  return aliases[lower] ?? null;
}

/**
 * Next action: single suggestion. Hard-fail if actionId unknown or reason
 * has no grounded sourceRefs (do not invent refs). enoughData false → empty OK.
 */
export function validateNextAction(
  raw: unknown,
  allowedKeys: Set<string>,
): ValidatedNextAction {
  if (!raw || typeof raw !== 'object') {
    throw new ValidationError('Next-action payload must be an object');
  }
  const obj = raw as Record<string, unknown>;
  const enoughData = Boolean(obj.enoughData);
  if (!enoughData) {
    return { enoughData: false, actionId: null, actionLabel: null, reason: null };
  }
  if (typeof obj.actionId !== 'string' || !obj.actionId.trim()) {
    throw new ValidationError('actionId required when enoughData is true');
  }
  const actionId = normalizeActionId(obj.actionId);
  if (!actionId) {
    throw new ValidationError(`Unknown actionId "${obj.actionId}"`);
  }
  if (!obj.reason || typeof obj.reason !== 'object') {
    throw new ValidationError('reason required');
  }
  const reasonObj = obj.reason as Record<string, unknown>;
  if (typeof reasonObj.text !== 'string' || !reasonObj.text.trim()) {
    throw new ValidationError('reason.text required');
  }
  const refs = filterSourceRefs(reasonObj.sourceRefs, allowedKeys);
  if (!refs) {
    throw new ValidationError('next-action: reason has no grounded sourceRefs');
  }
  return {
    enoughData: true,
    actionId,
    actionLabel: labelForActionId(actionId),
    reason: { text: reasonObj.text.trim(), sourceRefs: refs },
  };
}
