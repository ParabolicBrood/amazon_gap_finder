import { describe, it, expect } from 'vitest';
import { scrapeLiveAmazonSerp } from '../../src/services/clientLiveScraper';
import { dispatchWebhook } from '../../src/services/webhookService';
import { WebhookEndpoint } from '../../src/types';

describe('Client Scraper and Webhook Security Hardening', () => {
  it('should reject scrapeLiveAmazonSerp when unapproved/invalid marketplace domain is specified', async () => {
    // Pass a forged/unapproved marketplace parameter
    const res = await scrapeLiveAmazonSerp('organic matcha', 'EVIL_DOMAIN_INJECTION');
    expect(res.isObservedLive).toBe(false);
    expect(res.listings).toEqual([]);
    expect(res.status).toBe('[UNAUTHORIZED_DOMAIN]');
    expect(res.error).toContain('Target domain is restricted to official Amazon marketplaces');
  });

  it('should restrict outbound taxonomy requests strictly to ALLOWED_AMAZON_DOMAINS', async () => {
    const request = (await import('supertest')).default;
    const { createExpressApp } = await import('../../server');
    const clientLiveScraper = await import('../../src/services/clientLiveScraper');
    const { vi } = await import('vitest');
    const app = createExpressApp();

    const spy = vi.spyOn(clientLiveScraper, 'getMarketplaceLocalization').mockReturnValue({
      marketplace: 'EVIL',
      domain: '169.254.169.254',
      countryCode: 'EVIL',
      defaultZipCode: '00000',
      currency: 'USD',
      languageHeader: 'en-US',
      mid: 'EVIL123',
      completionHost: '169.254.169.254'
    });

    const originalFetch = global.fetch;
    let fetchCalledWith = '';

    global.fetch = (async (url: string) => {
      fetchCalledWith = url;
      return new Response('<html><body>directory</body></html>', { status: 200 });
    }) as any;

    try {
      const res = await request(app).get('/api/amazon/taxonomy?tld=169.254.169.254');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.live).toBe(false);
      // Verify no outbound fetch was executed to the non-whitelisted domain
      expect(fetchCalledWith).toBe('');
    } finally {
      spy.mockRestore();
      global.fetch = originalFetch;
    }
  });

  it('should block SSRF attempts targeting hex-encoded IPv6 loopback addresses in webhooks', async () => {
    const endpoint: WebhookEndpoint = {
      id: 'wh-test-ssrf',
      name: 'SSRF Test Endpoint',
      url: 'http://[::ffff:127.0.0.1]/webhook',
      platform: 'zapier',
      enabled: true,
      events: {
        blueOceanGapFound: true,
        autoPilotPrimeGap: false,
        xrayHighRevenueOpportunity: false,
        stockoutRiskAlert: false
      },
      minViabilityThreshold: 50,
      minGapThreshold: 50,
      minVolumeThreshold: 100,
      createdAt: Date.now()
    };

    const log = await dispatchWebhook(endpoint, 'TEST_EVENT', { keyword: 'test' });
    expect(log.status).toBe('failed');
    expect(log.errorMessage).toContain('SSRF_RESTRICTION');
  });
});
