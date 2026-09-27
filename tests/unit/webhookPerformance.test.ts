import { describe, it, expect, beforeEach } from 'vitest';
import {
  dispatchAutoPilotPrimeGap,
  dispatchBlueOceanGap,
  getWebhookEndpoints,
  saveWebhookEndpoints
} from '../../src/services/webhookService';
import { WebhookEndpoint, BlueOceanKeywordResult } from '../../src/types';

// Polyfill localStorage if not present in Node environment
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => store.set(key, val),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear()
  };
}

describe('Webhook Concurrent Dispatch Performance Benchmark', () => {
  const sampleResult: BlueOceanKeywordResult = {
    keyword: 'organic matcha green tea powder',
    viabilityScore: 85,
    notInTitlePercent: 80,
    estimatedMonthlySearches: 5000,
    opportunityLevel: 'Prime Gap',
    avgPrice: 29.99,
    priceCategory: 'Mid-tier',
    isEvergreen: true,
    coreNoun: 'matcha powder',
    analyzedProductsCount: 20,
    productsWithoutKeywordCount: 16,
    sampleTitles: ['Matcha Powder 100g', 'Organic Green Tea'],
    sourceStream: 'AutoPilot'
  };

  beforeEach(() => {
    localStorage.clear();
    // Setup 5 sample endpoints configured for autoPilotPrimeGap and blueOceanGapFound
    const endpoints: WebhookEndpoint[] = Array.from({ length: 5 }, (_, i) => ({
      id: `wh-sample-${i}`,
      name: `Sample Webhook ${i}`,
      url: `https://hooks.zapier.com/hooks/catch/sample/${i}`,
      platform: 'zapier',
      enabled: true,
      events: {
        blueOceanGapFound: true,
        autoPilotPrimeGap: true,
        xrayHighRevenueOpportunity: false,
        stockoutRiskAlert: false
      },
      minViabilityThreshold: 70,
      minGapThreshold: 70,
      minVolumeThreshold: 1000,
      createdAt: Date.now()
    }));
    saveWebhookEndpoints(endpoints);
  });

  it('dispatches AutoPilot Prime Gap webhooks concurrently across all eligible endpoints', async () => {
    const endpoints = getWebhookEndpoints();
    expect(endpoints.length).toBe(5);

    const start = Date.now();
    const logs = await dispatchAutoPilotPrimeGap(sampleResult, 'Grocery & Gourmet Food');
    const elapsed = Date.now() - start;

    expect(logs.length).toBe(5);
    console.log(`[Baseline] AutoPilot dispatch time for 5 endpoints: ${elapsed}ms`);
  });

  it('dispatches Blue Ocean Gap webhooks concurrently across all eligible endpoints', async () => {
    const start = Date.now();
    const logs = await dispatchBlueOceanGap(sampleResult);
    const elapsed = Date.now() - start;

    expect(logs.length).toBe(5);
    console.log(`[Baseline] Blue Ocean dispatch time for 5 endpoints: ${elapsed}ms`);
  });
});
