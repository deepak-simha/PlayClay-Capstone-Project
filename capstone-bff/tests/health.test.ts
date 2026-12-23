import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import type { Express } from 'express';

describe('GET /health', () => {
  let app: Express;

  beforeAll(() => {
    process.env.SESSION_SECRET = 'test-session-secret';
    process.env.CORS_ORIGINS = 'http://localhost:4200';
    app = createApp();
  });

  afterAll(() => {
    // no-op — app is not listening
  });

  it('returns 200 with status ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('capstone-bff');
  });
});
