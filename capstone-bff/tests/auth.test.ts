import type { Express } from 'express';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/playclay/login-client.js', () => ({
  loginToPlayClay: vi.fn(),
}));

import { createApp } from '../src/app.js';
import { loginToPlayClay } from '../src/playclay/login-client.js';
import { PlayClayApiError } from '../src/playclay/types.js';

const loginMock = vi.mocked(loginToPlayClay);

describe('auth routes', () => {
  let app: Express;

  beforeAll(() => {
    process.env.SESSION_SECRET = 'test-session-secret';
    process.env.CORS_ORIGINS = 'http://localhost:4200';
    app = createApp();
  });

  beforeEach(() => {
    loginMock.mockReset();
  });

  it('logs in, sets HttpOnly cookie, and omits cognitoToken from body', async () => {
    loginMock.mockResolvedValue({
      cognitoToken: 'secret-token',
      organizationId: 'org-1',
      userName: 'rep.jane',
    });

    const res = await request(app)
      .post('/v1/auth/login')
      .send({ userName: 'rep.jane', password: 'pw', isEncrypted: false });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      userName: 'rep.jane',
      organizationId: 'org-1',
    });
    expect(res.body.cognitoToken).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('secret-token');

    const setCookie = res.headers['set-cookie'];
    expect(setCookie).toBeDefined();
    const cookieHeader = Array.isArray(setCookie) ? setCookie.join(';') : String(setCookie);
    expect(cookieHeader.toLowerCase()).toContain('httponly');
    expect(cookieHeader).toContain('playclay.sid');
  });

  it('returns session profile when cookie present', async () => {
    loginMock.mockResolvedValue({
      cognitoToken: 'secret-token',
      organizationId: 'org-1',
      userName: 'rep.jane',
    });

    const agent = request.agent(app);
    await agent.post('/v1/auth/login').send({ userName: 'rep.jane', password: 'pw' });

    const session = await agent.get('/v1/auth/session');
    expect(session.status).toBe(200);
    expect(session.body).toEqual({
      authenticated: true,
      userName: 'rep.jane',
      organizationId: 'org-1',
    });
    expect(session.body.cognitoToken).toBeUndefined();
  });

  it('maps PlayClay login failure to statusDescription', async () => {
    loginMock.mockRejectedValue(
      new PlayClayApiError('Invalid credentials', 2001, 401),
    );

    const res = await request(app)
      .post('/v1/auth/login')
      .send({ userName: 'bad', password: 'bad' });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid credentials');
  });

  it('rejects empty credentials', async () => {
    const res = await request(app).post('/v1/auth/login').send({ userName: '', password: '' });
    expect(res.status).toBe(400);
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('rejects a user name or password longer than 128 characters (NFR11)', async () => {
    const tooLong = 'a'.repeat(129);
    const userRes = await request(app)
      .post('/v1/auth/login')
      .send({ userName: tooLong, password: 'pw' });
    expect(userRes.status).toBe(400);
    expect(userRes.body.message).toBe('User name is too long');

    const passRes = await request(app)
      .post('/v1/auth/login')
      .send({ userName: 'rep.jane', password: tooLong });
    expect(passRes.status).toBe(400);
    expect(passRes.body.message).toBe('Password is too long');
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('logout clears session', async () => {
    loginMock.mockResolvedValue({
      cognitoToken: 'secret-token',
      organizationId: 'org-1',
      userName: 'rep.jane',
    });

    const agent = request.agent(app);
    await agent.post('/v1/auth/login').send({ userName: 'rep.jane', password: 'pw' });
    const out = await agent.post('/v1/auth/logout');
    expect(out.status).toBe(200);

    const session = await agent.get('/v1/auth/session');
    expect(session.body.authenticated).toBe(false);
  });
});
