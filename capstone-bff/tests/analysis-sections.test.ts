import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockConverse } = vi.hoisted(() => ({
  mockConverse: vi.fn(),
}));

vi.mock('../src/playclay/login-client.js', () => ({
  loginToPlayClay: vi.fn(),
}));

vi.mock('../src/ai/bedrock-client.js', () => ({
  createBedrockConverse: () => mockConverse,
}));

import { createApp } from '../src/app.js';
import { loginToPlayClay } from '../src/playclay/login-client.js';

const loginMock = vi.mocked(loginToPlayClay);

async function signedIn(app: Express) {
  loginMock.mockResolvedValue({
    cognitoToken: 'secret-token',
    organizationId: 'org-1',
    userName: 'rep.jane',
  });
  const agent = request.agent(app);
  await agent.post('/v1/auth/login').send({ userName: 'rep.jane', password: 'pw' });
  return agent;
}

describe('analysis section routes', () => {
  let app: Express;

  beforeAll(() => {
    process.env.SESSION_SECRET = 'test-session-secret';
    process.env.CORS_ORIGINS = 'http://localhost:4200';
    app = createApp();
  });

  beforeEach(() => {
    loginMock.mockReset();
    mockConverse.mockReset();
  });

  it('returns validated summary from mocked Bedrock', async () => {
    mockConverse.mockResolvedValue({
      modelId: 'test',
      text: JSON.stringify({
        enoughData: true,
        statements: [
          {
            text: 'Sam is currently marked New.',
            sourceRefs: ['lead_name', 'lead_status'],
          },
        ],
      }),
    });

    const agent = await signedIn(app);
    const res = await agent.post('/v1/analysis/summary').send({
      leadId: 'L1',
      lead: { lead_name: 'Sam', lead_status: 'New', email: 'x@y.com' },
      activities: [],
    });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.data.statements[0].sourceRefs).toContain('lead_status');
    expect(mockConverse).toHaveBeenCalled();
    const userPrompt = mockConverse.mock.calls[0][1] as string;
    expect(userPrompt).not.toContain('x@y.com');
  });

  it('strips deny-listed keys from analysis options before Bedrock (R22)', async () => {
    mockConverse.mockResolvedValue({
      modelId: 'test',
      text: JSON.stringify({
        enoughData: true,
        statements: [
          {
            text: 'Sam is currently marked New.',
            sourceRefs: ['lead_name', 'lead_status'],
          },
        ],
      }),
    });

    const agent = await signedIn(app);
    const res = await agent.post('/v1/analysis/summary').send({
      leadId: 'L1',
      lead: { lead_name: 'Sam', lead_status: 'New' },
      activities: [],
      options: {
        email: 'secret@example.com',
        phone: '555-0100',
        gender: 'F',
        mobile: '555-0101',
        computedHints: { duplicateCount: 0 },
      },
    });

    expect(res.status).toBe(200);
    expect(mockConverse).toHaveBeenCalled();
    const userPrompt = mockConverse.mock.calls[0][1] as string;
    expect(userPrompt).not.toContain('secret@example.com');
    expect(userPrompt).not.toContain('555-0100');
    expect(userPrompt).not.toContain('555-0101');
    expect(userPrompt).toContain('computedHints');
    expect(userPrompt).toContain('duplicateCount');
  });

  it('keeps a possible-duplicate risk cited to email and phone field names (DEF-007)', async () => {
    mockConverse.mockResolvedValue({
      modelId: 'test',
      text: JSON.stringify({
        noneFound: false,
        risks: [
          {
            id: 'possible-duplicate',
            text: 'Possible duplicate of another organisation lead.',
            sourceRefs: ['email', 'phone'],
          },
        ],
      }),
    });

    const agent = await signedIn(app);
    const res = await agent.post('/v1/analysis/risks').send({
      leadId: 'L1',
      lead: {
        lead_name: 'Sam',
        lead_status: 'New',
        email: 'sam@example.com',
        phone: '555-0100',
      },
      activities: [],
      options: {
        computedHints: {
          isDuplicateFlag: false,
          possibleDuplicate: true,
          matchedLeadIds: ['L2'],
          duplicateSourceFields: ['email', 'phone'],
        },
      },
    });

    expect(res.status).toBe(200);
    expect(res.body.data.risks[0].sourceRefs).toEqual(['email', 'phone']);
    const userPrompt = mockConverse.mock.calls[0][1] as string;
    expect(userPrompt).toContain('matchedLeadIds');
    expect(userPrompt).toContain('L2');
    expect(userPrompt).not.toContain('sam@example.com');
    expect(userPrompt).not.toContain('555-0100');
  });

  it('keeps a missing-email risk cited to the Email field name (DEF-012)', async () => {
    mockConverse.mockResolvedValue({
      modelId: 'test',
      text: JSON.stringify({
        noneFound: false,
        risks: [
          {
            id: 'missing-email',
            text: 'Email is missing on this lead.',
            sourceRefs: ['Email', 'email'],
          },
        ],
      }),
    });

    const agent = await signedIn(app);
    const res = await agent.post('/v1/analysis/risks').send({
      leadId: 'L1',
      lead: { lead_name: 'Sam', lead_status: 'New', email: '', phone: '555-0100' },
      activities: [],
      options: {
        computedHints: {
          missingFields: ['Email'],
          missingFieldKeys: ['email'],
        },
      },
    });

    expect(res.status).toBe(200);
    expect(res.body.data.risks[0].sourceRefs).toEqual(['Email', 'email']);
    const userPrompt = mockConverse.mock.calls[0][1] as string;
    expect(userPrompt).toContain('missingFields');
    expect(userPrompt).toContain('Email');
    expect(userPrompt).not.toContain('555-0100');
  });

  it('rejects unknown actionId from model as unavailable', async () => {
    mockConverse.mockResolvedValue({
      modelId: 'test',
      text: JSON.stringify({
        enoughData: true,
        actionId: 'hack_the_planet',
        reason: { text: 'No', sourceRefs: ['lead_status'] },
      }),
    });

    const agent = await signedIn(app);
    const res = await agent.post('/v1/analysis/next-action').send({
      leadId: 'L1',
      lead: { lead_name: 'Sam', lead_status: 'New' },
      activities: [],
    });

    expect(res.status).toBe(503);
    expect(res.body.status).toBe('unavailable');
  });

  it('does not expose provider error details to the client', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockConverse.mockRejectedValue(
      new Error('AccessDeniedException: arn:aws:iam::123456789012:user/x is not authorized'),
    );

    const agent = await signedIn(app);
    for (const path of ['summary', 'risks', 'next-action', '_bedrock-ping']) {
      const res = await agent.post(`/v1/analysis/${path}`).send({
        leadId: 'L1',
        lead: { lead_name: 'Sam', lead_status: 'New' },
        activities: [],
      });

      expect(res.status).toBe(503);
      expect(res.body.message).toBe(
        'AI analysis is temporarily unavailable. Please try again later.',
      );
      expect(JSON.stringify(res.body)).not.toContain('arn:aws');
    }
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
