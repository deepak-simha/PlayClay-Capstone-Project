import { describe, expect, it } from 'vitest';
import { allowedActionIds } from '../src/ai/allowed-action-ids.js';
import {
  collectSourceKeys,
  validateNextAction,
  validateRisks,
  validateSummary,
  ValidationError,
} from '../src/ai/validator.js';

const keys = collectSourceKeys({
  leadId: 'L1',
  lead: { lead_name: 'Sam', lead_status: 'New', company: 'Acme' },
  activities: [{ activity_type: 'Call' }],
  missing: [],
});

describe('AiOutputValidator', () => {
  it('soft-drops unlinked statements and keeps grounded ones', () => {
    const result = validateSummary(
      {
        enoughData: true,
        statements: [
          { text: 'Invented fact.', sourceRefs: ['not_a_field'] },
          { text: 'Sam is New.', sourceRefs: ['lead_status'] },
        ],
      },
      keys,
    );
    expect(result.enoughData).toBe(true);
    expect(result.statements).toHaveLength(1);
  });

  it('returns not-enough-data when every statement is unlinked', () => {
    const result = validateSummary(
      {
        enoughData: true,
        statements: [{ text: 'Invented fact.', sourceRefs: ['not_a_field'] }],
      },
      keys,
    );
    expect(result.enoughData).toBe(false);
  });

  it('hard-fails when grounded summary exceeds 120 words (no truncate)', () => {
    const long = Array.from({ length: 121 }, () => 'word').join(' ');
    expect(() =>
      validateSummary(
        {
          enoughData: true,
          statements: [{ text: long, sourceRefs: ['lead_status'] }],
        },
        keys,
      ),
    ).toThrow(/120/);
  });

  it('rejects unknown actionId', () => {
    expect(() =>
      validateNextAction(
        {
          enoughData: true,
          actionId: 'send_flowers',
          reason: { text: 'Nope', sourceRefs: ['lead_status'] },
        },
        keys,
      ),
    ).toThrow(/Unknown actionId/);
  });

  it('hard-fails next-action when reason sourceRefs are all unlinked', () => {
    expect(() =>
      validateNextAction(
        {
          enoughData: true,
          actionId: 'schedule_first_call',
          reason: { text: 'Call them.', sourceRefs: ['not_real'] },
        },
        keys,
      ),
    ).toThrow(/grounded sourceRefs/);
  });

  it('accepts each of the four Q4 action IDs', () => {
    for (const actionId of allowedActionIds()) {
      const result = validateNextAction(
        {
          enoughData: true,
          actionId,
          reason: { text: 'Grounded reason.', sourceRefs: ['lead_status'] },
        },
        keys,
      );
      expect(result.enoughData).toBe(true);
      expect(result.actionId).toBe(actionId);
      expect(result.actionLabel).toBeTruthy();
    }
  });

  it('normalizes dotted sourceRefs and action aliases', () => {
    const next = validateNextAction(
      {
        enoughData: true,
        actionId: 'first_call',
        reason: { text: 'Call them.', sourceRefs: ['lead.lead_status'] },
      },
      keys,
    );
    expect(next.actionId).toBe('schedule_first_call');
    expect(next.reason?.sourceRefs).toContain('lead_status');
  });

  it('soft-drops unlinked risks and keeps grounded ones', () => {
    const result = validateRisks(
      {
        risks: [
          { id: 'x', text: 'Bad', sourceRefs: ['nope'] },
          { id: 'y', text: 'Missing company.', sourceRefs: ['company'] },
        ],
      },
      keys,
    );
    expect(result.risks).toHaveLength(1);
    expect(result.noneFound).toBe(false);
  });
});
