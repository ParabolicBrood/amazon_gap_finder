import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../../server';
import {
  AmazonLiveFetchException,
  detectAmazonChallenge,
  fetchAmazonLiveSerp,
  fetchAmazonLiveAutocomplete
} from '../../src/services/amazonScraperService';
import { AutoPilotHunterSession } from '../../src/services/autopilotHunterEngine';

describe('Fail-Closed Real-Time Amazon Pipeline Boundary Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // 1. Service Challenge Detection & Zero-Mock Assertion
  describe('AmazonScraperService Anti-Bot & Challenge Detection', () => {
    it('throws AmazonLiveFetchException with code RATE_LIMITED on HTTP 429', () => {
      expect(() => detectAmazonChallenge(429)).toThrow(AmazonLiveFetchException);
      try {
        detectAmazonChallenge(429);
      } catch (err: any) {
        expect(err).toBeInstanceOf(AmazonLiveFetchException);
        expect(err.code).toBe('RATE_LIMITED');
      }
    });

    it('throws AmazonLiveFetchException with code BLOCKED_CAPTCHA on HTTP 503', () => {
      expect(() => detectAmazonChallenge(503)).toThrow(AmazonLiveFetchException);
      try {
        detectAmazonChallenge(503);
      } catch (err: any) {
        expect(err).toBeInstanceOf(AmazonLiveFetchException);
        expect(err.code).toBe('BLOCKED_CAPTCHA');
      }
    });

    it('throws AmazonLiveFetchException on CAPTCHA / Robot Check HTML signatures', () => {
      const captchaHtmls = [
        '<html><body><img src="https://images-amazon.com/captcha/123.jpg"></body></html>',
        '<html><body><p>Type the characters you see in this image</p></body></html>',
        '<html><body><h1>Robot Check</h1></body></html>',
        '<html><body><p>enter the characters you see below</p></body></html>',
        '<html><body><form id="validateCaptcha"></form></body></html>',
        '<html><body><h1>Server Busy</h1></body></html>'
      ];

      for (const html of captchaHtmls) {
        expect(() => detectAmazonChallenge(200, html)).toThrow(AmazonLiveFetchException);
        try {
          detectAmazonChallenge(200, html);
        } catch (err: any) {
          expect(err).toBeInstanceOf(AmazonLiveFetchException);
          expect(err.code).toBe('BLOCKED_CAPTCHA');
        }
      }
    });

    it('asserts fetchAmazonLiveSerp throws AmazonLiveFetchException and does NOT return mock products when blocked', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        status: 429,
        ok: false,
        text: async () => 'Rate Limited'
      } as any);

      await expect(fetchAmazonLiveSerp('espresso puck screen')).rejects.toThrow(AmazonLiveFetchException);
    });

    it('asserts fetchAmazonLiveAutocomplete throws AmazonLiveFetchException and does NOT return mock suggestions when blocked', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        status: 200,
        ok: true,
        text: async () => '<html><body>Robot Check</body></html>'
      } as any);

      await expect(fetchAmazonLiveAutocomplete('espresso')).rejects.toThrow(AmazonLiveFetchException);
    });
  });

  // 2. API Route Error Response Verification
  describe('API Routes Fail-Closed 503 Response Payload', () => {
    const app = createExpressApp();

    it('emits a 503 with exact error payload on /api/serp when Amazon is blocked', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        status: 503,
        ok: false,
        text: async () => 'Service Unavailable'
      } as any);

      const res = await request(app).get('/api/serp?keyword=berberine');
      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.status).toBe('LIVE_DATA_UNAVAILABLE');
      expect(res.body.code).toBe('BLOCKED_CAPTCHA');
      expect(res.body.error).toBe('AMAZON_BLOCKED');
      expect(res.body.message).toContain('rate-limited the live request');
    });

    it('emits a 503 with exact error payload on /api/scrape/live-serp when Amazon is throttled', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        status: 429,
        ok: false,
        text: async () => 'Too Many Requests'
      } as any);

      const res = await request(app).get('/api/scrape/live-serp?keyword=turmeric');
      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.status).toBe('LIVE_DATA_UNAVAILABLE');
      expect(res.body.code).toBe('RATE_LIMITED');
      expect(res.body.error).toBe('AMAZON_BLOCKED');
    });

    it('emits a 503 with exact error payload on /api/amazon-suggest when Amazon is blocked', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        status: 200,
        ok: true,
        text: async () => '<html><body>Type the characters you see in this image</body></html>'
      } as any);

      const res = await request(app).get('/api/amazon-suggest?q=electrolytes');
      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.status).toBe('LIVE_DATA_UNAVAILABLE');
      expect(res.body.code).toBe('BLOCKED_CAPTCHA');
      expect(res.body.error).toBe('AMAZON_BLOCKED');
    });

    it('emits a 503 with exact error payload on /api/amazon-autocomplete when network times out', async () => {
      vi.spyOn(globalThis, 'fetch').mockImplementationOnce(() => {
        const err = new Error('Network timeout');
        err.name = 'AbortError';
        return Promise.reject(err);
      });

      const res = await request(app).get('/api/amazon-autocomplete?q=creatine');
      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.status).toBe('LIVE_DATA_UNAVAILABLE');
      expect(res.body.code).toBe('NETWORK_FAIL');
      expect(res.body.error).toBe('AMAZON_BLOCKED');
    });
  });

  // 3. Frontend & Engine State Transition Assertion
  describe('Frontend & Engine State Transition to ERROR_LIVE_DATA_BLOCKED', () => {
    it('transitions AutoPilotHunterSession status to ERROR_LIVE_DATA_BLOCKED on throttling without crashing', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue({
        status: 429,
        ok: false,
        text: async () => 'Rate Limit 429'
      } as any);

      const session = new AutoPilotHunterSession({
        marketplace: 'US',
        category: 'Grocery & Gourmet Food',
        categoryAlias: 'grocery',
        durationMinutes: 1,
        probeIntervalMs: 100,
        explorationStrategy: 'category-roots',
        minGapPercent: 70,
        minSearchVolume: 800,
        targetPriceMin: 15,
        targetPriceMax: 85,
        soundAlerts: false,
        autoSaveGaps: false,
        stopAfterGapsFound: 5,
        customSeedPrefixes: ['tea']
      });

      session.start();

      // Wait briefly for autonomous loop to process probe and hit throttling error
      await new Promise(r => setTimeout(r, 600));

      const stats = session.getStats();
      expect(stats.status).toBe('ERROR_LIVE_DATA_BLOCKED');
      session.stop();
    });
  });
});
