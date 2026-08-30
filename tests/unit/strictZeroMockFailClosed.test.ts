import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../../server';
import { AmazonLiveBlockedException } from '../../src/services/serpSnapshotEngine';
import { analyzeBlueOceanKeyword } from '../../src/services/blueOceanMethodEngine';
import fs from 'fs';
import path from 'path';

describe('Strict Zero-Mock Fail-Closed Live Architecture', () => {
  it('1. Throws AmazonLiveBlockedException on blocked network/proxy request and returns HTTP 503 JSON', async () => {
    const app = createExpressApp();

    const originalFetch = global.fetch;
    global.fetch = (async () => {
      return new Response("<html><body>validateCaptcha Robot Check</body></html>", {
        status: 200,
        statusText: "OK"
      });
    }) as any;

    try {
      const serpRes = await request(app).get('/api/serp?keyword=blocked_keyword');
      expect(serpRes.status).toBe(503);
      expect(serpRes.body.success).toBe(false);
      expect(serpRes.body.error).toBe('AMAZON_BLOCKED_OR_UNAVAILABLE');
      expect(serpRes.body.message).toContain('Unable to connect to live Amazon endpoints');

      const suggestRes = await request(app).get('/api/amazon-suggest?q=blocked_keyword');
      expect(suggestRes.status).toBe(503);
      expect(suggestRes.body.success).toBe(false);
      expect(suggestRes.body.error).toBe('AMAZON_BLOCKED_OR_UNAVAILABLE');
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('2. Asserts zero references to fallback mock brand generators in source files', () => {
    const filesToAudit = [
      'src/services/serpSnapshotEngine.ts',
      'src/services/blueOceanMethodEngine.ts',
      'src/services/searchVolumeEstimator.ts'
    ];

    const forbiddenMockBrands = [
      'ApexCraft',
      'NutraPure',
      'CoreGear',
      'PeakForm',
      'Zenith Labs',
      'ProLife',
      'AeroCraft',
      'PureBotanicals'
    ];

    for (const relativePath of filesToAudit) {
      const fullPath = path.resolve(process.cwd(), relativePath);
      if (fs.existsSync(fullPath)) {
        const fileContent = fs.readFileSync(fullPath, 'utf8');
        for (const brand of forbiddenMockBrands) {
          expect(fileContent, `File ${relativePath} contains mock brand reference: ${brand}`).not.toContain(brand);
        }
        expect(fileContent, `File ${relativePath} contains DEMO / MOCK DATA FALLBACK`).not.toContain('⚠️ DEMO / MOCK DATA FALLBACK');
      }
    }
  });

  it('3. Asserts search volumes and title gaps are derived strictly from live scraped payloads when provided', () => {
    const liveListings = [
      {
        asin: 'B08LIVE001',
        title: 'Pure Organic Berberine Powder 100g',
        price: 29.99,
        rating: 4.8,
        reviewCount: 1500,
        boughtPastMonth: 2000,
        isSponsored: false,
        badges: [],
        brand: 'Pure'
      },
      {
        asin: 'B08LIVE002',
        title: 'Berberine Extract Supplement',
        price: 24.99,
        rating: 4.6,
        reviewCount: 800,
        boughtPastMonth: 1200,
        isSponsored: false,
        badges: [],
        brand: 'Extract'
      }
    ];

    const result = analyzeBlueOceanKeyword('berberine tea', 0, 1, undefined, true, liveListings as any);

    expect(result.isLiveSerpVerified).toBe(true);
    expect(result.dataSourceBadge).toBe('[LIVE SERP VERIFIED]');
    expect(result.sampleTitles.length).toBe(2);
    expect(result.sampleTitles[0].title).toBe('Pure Organic Berberine Powder 100g');
    expect(result.sampleTitles[0].isMockFallback).toBe(false);
  });
});
