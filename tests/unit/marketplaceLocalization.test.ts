import { describe, it, expect } from 'vitest';
import request from 'supertest';
import {
  MARKETPLACE_LOCALIZATIONS,
  getMarketplaceLocalization,
  getLocalizedBrowserHeaders
} from '../../src/services/clientLiveScraper';
import { createExpressApp } from '../../server';

describe('Marketplace Geo-IP & Delivery Postal Code Localization', () => {
  it('should define authoritative MARKETPLACE_LOCALIZATIONS for US, UK, DE, and CA', () => {
    expect(MARKETPLACE_LOCALIZATIONS.US).toEqual({
      marketplace: 'US',
      domain: 'amazon.com',
      countryCode: 'US',
      defaultZipCode: '10001',
      currency: 'USD',
      languageHeader: 'en-US,en;q=0.9',
      mid: 'ATVPDKIKX0DER',
      completionHost: 'completion.amazon.com'
    });

    expect(MARKETPLACE_LOCALIZATIONS.UK).toEqual({
      marketplace: 'UK',
      domain: 'amazon.co.uk',
      countryCode: 'GB',
      defaultZipCode: 'SW1A 1AA',
      currency: 'GBP',
      languageHeader: 'en-GB,en;q=0.9',
      mid: 'A1F83G8C2ARO7P',
      completionHost: 'completion.amazon.co.uk'
    });

    expect(MARKETPLACE_LOCALIZATIONS.DE).toEqual({
      marketplace: 'DE',
      domain: 'amazon.de',
      countryCode: 'DE',
      defaultZipCode: '10115',
      currency: 'EUR',
      languageHeader: 'de-DE,de;q=0.9',
      mid: 'A1PA6795UKMFR9',
      completionHost: 'completion.amazon.de'
    });

    expect(MARKETPLACE_LOCALIZATIONS.CA).toEqual({
      marketplace: 'CA',
      domain: 'amazon.ca',
      countryCode: 'CA',
      defaultZipCode: 'M5V 2T6',
      currency: 'CAD',
      languageHeader: 'en-CA,en;q=0.9',
      mid: 'A2EUQ1WTGCTBG2',
      completionHost: 'completion.amazon.ca'
    });
  });

  it('should resolve getMarketplaceLocalization accurately across aliases and fallbacks', () => {
    expect(getMarketplaceLocalization('US').marketplace).toBe('US');
    expect(getMarketplaceLocalization('UK').marketplace).toBe('UK');
    expect(getMarketplaceLocalization('GB').marketplace).toBe('UK');
    expect(getMarketplaceLocalization('amazon.co.uk').marketplace).toBe('UK');
    expect(getMarketplaceLocalization('DE').marketplace).toBe('DE');
    expect(getMarketplaceLocalization('CA').marketplace).toBe('CA');
    expect(getMarketplaceLocalization('UNKNOWN').marketplace).toBe('US');
    expect(getMarketplaceLocalization().marketplace).toBe('US');
  });

  it('should sanitize malformed, non-string, or path injection inputs safely to US defaults', () => {
    expect(getMarketplaceLocalization(null as any).marketplace).toBe('US');
    expect(getMarketplaceLocalization(undefined as any).marketplace).toBe('US');
    expect(getMarketplaceLocalization(12345 as any).marketplace).toBe('US');
    expect(getMarketplaceLocalization('../../etc/passwd').marketplace).toBe('US');
    expect(getMarketplaceLocalization('<script>alert("xss")</script>').marketplace).toBe('US');
    expect(getMarketplaceLocalization('A'.repeat(150)).marketplace).toBe('US');
  });

  it('should construct localized browser headers with exact postal code and language headers', () => {
    const usHeaders = getLocalizedBrowserHeaders('US');
    expect(usHeaders['Accept-Language']).toBe('en-US,en;q=0.9');
    expect(usHeaders['Cookie']).toContain('zip-code=10001');
    expect(usHeaders['Cookie']).toContain('i18n-prefs=USD');

    const ukHeaders = getLocalizedBrowserHeaders('UK');
    expect(ukHeaders['Accept-Language']).toBe('en-GB,en;q=0.9');
    expect(ukHeaders['Cookie']).toContain('zip-code=SW1A 1AA');
    expect(ukHeaders['Cookie']).toContain('i18n-prefs=GBP');

    const deHeaders = getLocalizedBrowserHeaders('DE');
    expect(deHeaders['Accept-Language']).toBe('de-DE,de;q=0.9');
    expect(deHeaders['Cookie']).toContain('zip-code=10115');
    expect(deHeaders['Cookie']).toContain('i18n-prefs=EUR');

    const caHeaders = getLocalizedBrowserHeaders('CA');
    expect(caHeaders['Accept-Language']).toBe('en-CA,en;q=0.9');
    expect(caHeaders['Cookie']).toContain('zip-code=M5V 2T6');
    expect(caHeaders['Cookie']).toContain('i18n-prefs=CAD');
  });

  it('should handle taxonomy requests with localized marketplace parameters', async () => {
    const app = createExpressApp();
    const resUk = await request(app).get('/api/amazon/taxonomy?marketplace=UK');
    expect(resUk.status).toBe(200);
    expect(resUk.body.success).toBe(true);
    expect(resUk.body.marketplace).toBe('UK');
    expect(resUk.body.domain).toBe('amazon.co.uk');

    const resDe = await request(app).get('/api/amazon/taxonomy?marketplace=DE');
    expect(resDe.status).toBe(200);
    expect(resDe.body.success).toBe(true);
    expect(resDe.body.marketplace).toBe('DE');
    expect(resDe.body.domain).toBe('amazon.de');
  });

  it('should respond appropriately for live-serp requests across supported marketplaces', async () => {
    const app = createExpressApp();
    const res = await request(app).get('/api/scrape/live-serp?keyword=berberine&marketplace=UK');
    expect([200, 503]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body.marketplace).toBe('UK');
    }
  });
});
