import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  dispatchBlueOceanGap,
  dispatchAutoPilotPrimeGap,
  saveWebhookEndpoints,
  getWebhookEndpoints,
  WebhookEndpoint
} from '../../src/services/webhookService';
import { BlueOceanKeywordResult } from '../../src/types';

describe('Webhook Dispatch Performance & Concurrency Benchmark', () => {
  let storageMap = new Map<string, string>();

  beforeEach(() => {
    storageMap.clear();
    const mockLocalStorage = {
      getItem: (key: string) => storageMap.get(key) || null,
      setItem: (key: string, value: string) => { storageMap.set(key, value); },
      removeItem: (key: string) => { storageMap.delete(key); },
      clear: () => { storageMap.clear(); }
    };

    globalThis.localStorage = mockLocalStorage as any;
  });

  afterEach(() => {
    storageMap.clear();
  });

  const mockResult: BlueOceanKeywordResult = {
    id: 'res-1',
    keyword: 'silicone stretch lids',
    viabilityScore: 85,
    estimatedMonthlySearches: 5000,
    estimatedSearchFrequencyRank: 12000,
    notInTitlePercent: 80,
    avgPrice: 24.99,
    priceCategory: 'Ideal Margin ($25-$85)',
    isEvergreen: true,
    evergreenStatus: 'Evergreen',
    opportunityLevel: 'Prime Gap',
    status: '🎯 GAP FOUND',
    depth: 1,
    category: 'Kitchen & Dining',
    details: 'High demand, low title competition',
    analyzedProductsCount: 10,
    productsWithoutKeywordCount: 8,
    coreNoun: 'silicone lids',
    sampleTitles: [],
    timestamp: Date.now()
  };

  it('dispatches Blue Ocean Gap alerts concurrently across 5 endpoints in ~380ms', async () => {
    const testEndpoints: WebhookEndpoint[] = Array.from({ length: 5 }, (_, i) => ({
      id: `wh-sample-${i}`,
      name: `Sample Webhook ${i}`,
      url: `https://hooks.example.com/catch/sample/${i}`,
      platform: 'zapier',
      enabled: true,
      events: {
        blueOceanGapFound: true,
        autoPilotPrimeGap: true,
        xrayHighRevenueOpportunity: true,
        stockoutRiskAlert: false
      },
      minViabilityThreshold: 50,
      minGapThreshold: 50,
      minVolumeThreshold: 100,
      createdAt: Date.now()
    }));

    saveWebhookEndpoints(testEndpoints);

    const startTime = Date.now();
    const logs = await dispatchBlueOceanGap(mockResult);
    const duration = Date.now() - startTime;

    expect(logs.length).toBe(5);
    for (const log of logs) {
      expect(log.status).toBe('simulated');
    }
    // Concurrent execution should take ~380-500ms instead of 5 * 380ms = 1900ms
    expect(duration).toBeLessThan(1200);

    console.log(`[BENCHMARK CONCURRENT] Dispatched 5 Blue Ocean webhooks in ${duration}ms`);
  });

  it('dispatches AutoPilot Prime Gap alerts concurrently across multiple endpoints', async () => {
    const testEndpoints: WebhookEndpoint[] = Array.from({ length: 4 }, (_, i) => ({
      id: `wh-ap-${i}`,
      name: `AutoPilot Webhook ${i}`,
      url: `https://hooks.example.com/catch/sample/ap/${i}`,
      platform: 'slack',
      enabled: true,
      events: {
        blueOceanGapFound: false,
        autoPilotPrimeGap: true,
        xrayHighRevenueOpportunity: false,
        stockoutRiskAlert: false
      },
      minViabilityThreshold: 60,
      minGapThreshold: 60,
      minVolumeThreshold: 100,
      createdAt: Date.now()
    }));

    saveWebhookEndpoints(testEndpoints);

    const startTime = Date.now();
    const logs = await dispatchAutoPilotPrimeGap(mockResult, 'Kitchen & Dining');
    const duration = Date.now() - startTime;

    expect(logs.length).toBe(4);
    for (const log of logs) {
      expect(log.status).toBe('simulated');
      expect(log.event).toBe('AUTOPILOT_PRIME_GAP_VERIFIED');
    }
    expect(duration).toBeLessThan(1200);

    console.log(`[BENCHMARK CONCURRENT] Dispatched 4 AutoPilot webhooks in ${duration}ms`);
  });

  it('returns empty array immediately if no endpoints match filter conditions', async () => {
    const disabledEndpoints: WebhookEndpoint[] = [
      {
        id: 'wh-disabled',
        name: 'Disabled Webhook',
        url: 'https://hooks.example.com/catch/sample/disabled',
        platform: 'discord',
        enabled: false,
        events: {
          blueOceanGapFound: true,
          autoPilotPrimeGap: true,
          xrayHighRevenueOpportunity: false,
          stockoutRiskAlert: false
        },
        minViabilityThreshold: 50,
        minGapThreshold: 50,
        minVolumeThreshold: 100,
        createdAt: Date.now()
      }
    ];

    saveWebhookEndpoints(disabledEndpoints);

    const logs = await dispatchBlueOceanGap(mockResult);
    expect(logs).toEqual([]);
  });
});
