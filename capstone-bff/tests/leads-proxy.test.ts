import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/playclay/login-client.js', () => ({
  loginToPlayClay: vi.fn(),
}));

vi.mock('../src/playclay/proxy-client.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/playclay/proxy-client.js')>();
  return {
    ...actual,
    proxyPlayClayGet: vi.fn(),
  };
});

import { createApp } from '../src/app.js';
import { loginToPlayClay } from '../src/playclay/login-client.js';
import { proxyPlayClayGet } from '../src/playclay/proxy-client.js';

const loginMock = vi.mocked(loginToPlayClay);
const proxyMock = vi.mocked(proxyPlayClayGet);

async function signedInAgent(app: Express) {
  loginMock.mockResolvedValue({
    cognitoToken: 'secret-token',
    organizationId: 'org-1',
    userName: 'rep.jane',
  });
  const agent = request.agent(app);
  await agent.post('/v1/auth/login').send({ userName: 'rep.jane', password: 'pw' });
  return agent;
}

describe('leads + activity proxy', () => {
  let app: Express;

  beforeAll(() => {
    process.env.SESSION_SECRET = 'test-session-secret';
    process.env.CORS_ORIGINS = 'http://localhost:4200';
    process.env.PLAYCLAY_LEADS_URL = 'https://example.test/leads';
    process.env.PLAYCLAY_ACTIVITY_URL = 'https://example.test/activity';
    app = createApp();
  });

  beforeEach(() => {
    loginMock.mockReset();
    proxyMock.mockReset();
  });

  it('returns 401 for /v1/leads without session', async () => {
    const res = await request(app).get('/v1/leads');
    expect(res.status).toBe(401);
    expect(proxyMock).not.toHaveBeenCalled();
  });

  it('lists leads with session token and orgId', async () => {
    const agent = await signedInAgent(app);
    proxyMock.mockResolvedValue({
      statusCode: 1000,
      records: [{ leadId: 'L1', firstName: 'Ada' }],
      total: 1,
    });

    const res = await agent.get('/v1/leads').query({ offset: 0, limit: 30 });
    expect(res.status).toBe(200);
    expect(res.body.statusCode).toBe(1000);
    expect(res.body.records).toHaveLength(1);

    expect(proxyMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        orgId: 'org-1',
        offset: '0',
        limit: '30',
        includeTotal: 'true',
      }),
      'secret-token',
    );
  });

  it('fetches lead by id', async () => {
    const agent = await signedInAgent(app);
    proxyMock.mockResolvedValue({
      statusCode: 1000,
      records: [{ leadId: 'L1', firstName: 'Ada' }],
    });

    const res = await agent.get('/v1/leads/L1');
    expect(res.status).toBe(200);
    expect(proxyMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ orgId: 'org-1', leadId: 'L1' }),
      'secret-token',
    );
  });

  it('proxies activity for a lead', async () => {
    const agent = await signedInAgent(app);
    proxyMock.mockResolvedValue({
      statusCode: 1000,
      records: [{ activityId: 'A1' }],
      total: 1,
    });

    const res = await agent.get('/v1/activity').query({ leadId: 'L1' });
    expect(res.status).toBe(200);
    expect(res.body.records).toHaveLength(1);
    expect(proxyMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ orgId: 'org-1', leadId: 'L1' }),
      'secret-token',
    );
  });

  it('maps non-1000 PlayClay status to error with statusDescription', async () => {
    const agent = await signedInAgent(app);
    proxyMock.mockResolvedValue({
      statusCode: 2001,
      statusDescription: 'Org not authorised',
      records: [],
    });

    const res = await agent.get('/v1/leads');
    expect(res.status).toBe(502);
    expect(res.body.statusDescription).toBe('Org not authorised');
  });
});
