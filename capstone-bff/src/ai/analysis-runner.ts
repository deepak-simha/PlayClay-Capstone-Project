import type { AnalysisModelInput } from './build-model-input.js';
import { buildModelInput } from './build-model-input.js';
import type { ConverseFn } from './bedrock-client.js';
import { payloadContainsDeniedKey, stripDeniedFields } from './deny-list.js';
import { buildUserPrompt, loadSystemPrompt, type AnalysisSection } from './prompts.js';
import {
  collectSourceKeys,
  parseJsonObject,
  validateNextAction,
  validateRisks,
  validateSummary,
  type ValidatedNextAction,
  type ValidatedRisks,
  type ValidatedSummary,
} from './validator.js';

const MAX_RETRIES = 2;

/** Shown to users. Provider and SDK error details stay in the server log. */
export const AI_UNAVAILABLE_MESSAGE =
  'AI analysis is temporarily unavailable. Please try again later.';

export type AnalysisResult =
  | { status: 'ok'; section: 'summary'; data: ValidatedSummary }
  | { status: 'ok'; section: 'risks'; data: ValidatedRisks }
  | { status: 'ok'; section: 'next-action'; data: ValidatedNextAction }
  | { status: 'unavailable'; message: string };

export async function runAnalysisSection(
  section: AnalysisSection,
  leadId: string,
  lead: Record<string, unknown> | null | undefined,
  activities: Record<string, unknown>[] | null | undefined,
  converse: ConverseFn,
  extras?: Record<string, unknown>,
): Promise<AnalysisResult> {
  let modelInput: AnalysisModelInput;
  try {
    modelInput = buildModelInput(leadId, lead, activities);
  } catch (err) {
    console.error(`[capstone-bff] ${section} model input failed:`, err);
    return { status: 'unavailable', message: AI_UNAVAILABLE_MESSAGE };
  }

  if (modelInput.missing.includes('lead')) {
    return { status: 'unavailable', message: 'Lead data was not available for AI' };
  }

  let safeExtras: Record<string, unknown> | undefined;
  if (extras) {
    safeExtras = stripDeniedFields(extras) as Record<string, unknown>;
    if (payloadContainsDeniedKey(safeExtras)) {
      console.error(`[capstone-bff] ${section} extras still contained deny-listed keys`);
      return { status: 'unavailable', message: AI_UNAVAILABLE_MESSAGE };
    }
  }

  const allowedKeys = collectSourceKeys(modelInput);
  if (safeExtras) {
    for (const key of Object.keys(safeExtras)) {
      allowedKeys.add(key);
    }
    // also walk extras for nested keys (e.g. computedHints fields)
    for (const key of collectSourceKeys(safeExtras)) {
      allowedKeys.add(key);
    }
    // Field names cited by the duplicate check (values stay deny-listed).
    addComputedCitationKeys(safeExtras, allowedKeys);
  }

  const system = loadSystemPrompt(section);
  const user = buildUserPrompt(section, modelInput, safeExtras);

  let lastError: unknown = 'Bedrock invoke failed';
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const { text } = await converse(system, user);
      if (!text.trim()) {
        lastError = 'Empty model response';
        continue;
      }
      const parsed = parseJsonObject(text);
      if (section === 'summary') {
        return { status: 'ok', section, data: validateSummary(parsed, allowedKeys) };
      }
      if (section === 'risks') {
        return { status: 'ok', section, data: validateRisks(parsed, allowedKeys) };
      }
      return { status: 'ok', section, data: validateNextAction(parsed, allowedKeys) };
    } catch (err) {
      lastError = err;
    }
  }

  console.error(`[capstone-bff] ${section} analysis failed:`, lastError);
  return { status: 'unavailable', message: AI_UNAVAILABLE_MESSAGE };
}

const CITABLE_DUPLICATE_FIELDS = new Set(['email', 'phone', 'is_duplicate']);

function addComputedCitationKeys(
  extras: Record<string, unknown>,
  allowedKeys: Set<string>,
): void {
  const hints = extras['computedHints'];
  if (!hints || typeof hints !== 'object' || Array.isArray(hints)) {
    return;
  }
  const fields = (hints as Record<string, unknown>)['duplicateSourceFields'];
  if (Array.isArray(fields)) {
    for (const field of fields) {
      if (typeof field === 'string' && CITABLE_DUPLICATE_FIELDS.has(field)) {
        allowedKeys.add(field);
      }
    }
  }
  for (const key of ['missingFields', 'missingFieldKeys'] as const) {
    const fields = (hints as Record<string, unknown>)[key];
    if (!Array.isArray(fields)) {
      continue;
    }
    for (const field of fields) {
      if (typeof field === 'string' && field.trim()) {
        allowedKeys.add(field.trim());
      }
    }
  }
}
