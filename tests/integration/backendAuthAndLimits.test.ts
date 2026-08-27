import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp, userRequestTrackers } from '../../server';

describe('Backend Auth, Validation & Rate Limiting Integration Suite', () => {
  const app = createExpressApp();

  beforeEach(() => {
    userRequestTrackers.clear();
  });

  it('rejects invalid request payloads with HTTP 400 Bad Request', async () => {
    const res = await request(app)
      .post('/api/scan-niche')
      .send({
        query: 'x'.repeat(300) // Exceeds 200 character max limit in schema
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe('Invalid request payload');
  });

  it('enforces AI hourly rate limiting on protected endpoints after 30 calls', async () => {
    // Send 30 valid calls
    for (let i = 0; i < 30; i++) {
      const res = await request(app)
        .post('/api/scan-niche')
        .send({ query: 'garlic press' });
      expect(res.status).toBe(200);
    }

    // 31st call should trigger 429 Too Many Requests
    const rateLimitedRes = await request(app)
      .post('/api/scan-niche')
      .send({ query: 'garlic press' });

    expect(rateLimitedRes.status).toBe(429);
    expect(rateLimitedRes.body.success).toBe(false);
    expect(rateLimitedRes.body.rateLimited).toBe(true);
    expect(rateLimitedRes.body.error).toContain('AI Quota Exceeded');
  });

  it('verifies system health check endpoint', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.timestamp).toBeDefined();
  });
});
