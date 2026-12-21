import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/playclay/login-client.js', () => ({
  loginToPlayClay: vi.fn(),
}));

import { createApp } from '../src/app.js';
import { loginToPlayClay } from '../src/playclay/login-client.js';

const loginMock = vi.mocked(loginToPlayClay);

describe('analysis preview-input', () => {
  let app: Express;

  beforeAll(() => {
    process.env.SESSION_SECRET = 'test-session-secret';
    process.env.CORS_ORIGINS = 'http://localhost:4200';
    app = createApp();
  });

  beforeEach(() => {
    loginMock.mockReset();
  });

  it('requires session', async () => {
    const res = await request(app)
      .post('/v1/analysis/preview-input')
      .send({ leadId: 'L1', lead: { email: 'x' } });
    expect(res.status).toBe(401);
  });

  it('returns stripped model input for signed-in session', async () => {
    loginMock.mockResolvedValue({
      cognitoToken: 'secret-token',
      organizationId: 'org-1',
      userName: 'rep.jane',
    });
    const agent = request.agent(app);
    await agent.post('/v1/auth/login').send({ userName: 'rep.jane', password: 'pw' });

    const res = await agent.post('/v1/analysis/preview-input').send({
      leadId: 'L1',
      lead: { lead_name: 'Sam', email: 'sam@example.com', phone: '1', gender: 'F' },
      activities: [{ activity_type: 'Call', Email: 'hidden@x.com' }],
    });

    expect(res.status).toBe(200);
    expect(res.body.input.lead.email).toBeUndefined();
    expect(res.body.input.lead.phone).toBeUndefined();
    expect(res.body.input.lead.gender).toBeUndefined();
    expect(res.body.input.lead.lead_name).toBe('Sam');
    expect(res.body.input.activities[0].Email).toBeUndefined();
  });

  it('records missing activities when the SPA omits them after a failed fetch (R22.AC3)', async () => {
    loginMock.mockResolvedValue({
      cognitoToken: 'secret-token',
      organizationId: 'org-1',
      userName: 'rep.jane',
    });
    const agent = request.agent(app);
    await agent.post('/v1/auth/login').send({ userName: 'rep.jane', password: 'pw' });

    const res = await agent.post('/v1/analysis/preview-input').send({
      leadId: 'L1',
      lead: { lead_name: 'Sam', mobile: '555-0100' },
    });

    expect(res.status).toBe(200);
    expect(res.body.input.missing).toContain('activities');
    expect(res.body.input.lead.mobile).toBeUndefined();
    expect(res.body.input.lead.lead_name).toBe('Sam');
  });
});
