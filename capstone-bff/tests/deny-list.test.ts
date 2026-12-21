import { describe, expect, it } from 'vitest';
import { buildModelInput } from '../src/ai/build-model-input.js';
import {
  payloadContainsDeniedKey,
  stripDeniedFields,
} from '../src/ai/deny-list.js';

describe('AI deny-list (R22)', () => {
  it('strips gender, email, phone from lead (R22.AC2)', () => {
    const lead = {
      lead_name: 'Sam',
      company: 'Acme',
      gender: 'F',
      email: 'sam@example.com',
      phone: '555-0100',
    };
    const stripped = stripDeniedFields(lead) as Record<string, unknown>;
    expect(stripped).toEqual({ lead_name: 'Sam', company: 'Acme' });
    expect(payloadContainsDeniedKey(stripped)).toBe(false);
  });

  it('strips nested and case-variant keys (R22.AC4)', () => {
    const payload = {
      Lead: {
        Email: 'a@b.com',
        Phone: '1',
        Gender: 'M',
        mobile: '2',
        nested: { email: 'x@y.com', ok: true },
      },
      activities: [{ description: 'Call', Email: 'z@z.com' }],
    };
    const stripped = stripDeniedFields(payload) as {
      Lead: { nested: { ok: boolean }; Email?: string };
      activities: Array<{ description: string; Email?: string }>;
    };
    expect(stripped.Lead.Email).toBeUndefined();
    expect(stripped.Lead.nested).toEqual({ ok: true });
    expect(stripped.activities[0].Email).toBeUndefined();
    expect(stripped.activities[0].description).toBe('Call');
  });

  it('buildModelInput records missing activities (R22.AC3)', () => {
    const input = buildModelInput('L1', { lead_name: 'Sam', email: 'x' }, null);
    expect(input.missing).toContain('activities');
    expect(input.lead.email).toBeUndefined();
    expect(input.lead.lead_name).toBe('Sam');
  });

  it('buildModelInput never leaves denied keys', () => {
    const input = buildModelInput(
      'L1',
      { lead_name: 'Sam', email: 'x', phone: 'y', Gender: 'F' },
      [{ activity_type: 'Call', Email: 'z' }],
    );
    expect(payloadContainsDeniedKey(input)).toBe(false);
  });
});
