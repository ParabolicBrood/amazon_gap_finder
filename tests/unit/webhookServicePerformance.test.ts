import { describe, it, expect, beforeEach } from 'vitest';
import {
  dispatchBlueOceanGap,
  dispatchAutoPilotPrimeGap,
  saveWebhookEndpoints,
  clearWebhookLogs
} from '../../src/services/webhookService';
import { WebhookEndpoint, BlueOceanKeywordResult } from '../../src/types';

// Mock localStorage for Node/Bun runtime environment
const storageMap = new Map<string, string>();
if (typeof global.localStorage === 'undefined' || !global.localStorage) {
  (global as any).localStorage = {
    getItem: (key: string) => storageMap.get(key) ?? null,
    setItem: (key: string, value: string) => { storageMap.set(key, value); },
    removeItem: (key: string) => { storageMap.delete(key); },
    clear: () => { storageMap.clear(); },
    length: 0,
    key: () => null
  };
}

describe('Webhook Concurrent Dispatch Performance & Functional Tests', () => {
  beforeEach(() => {
    storageMap.clear();
    clearWebhookLogs();
  });

  const mockResult: BlueOceanKeywordResult = {
    keyword: 'organic silicone food covers',
    viabilityScore: 85,
    notInTitlePercent: 80,
    estimatedMonthlySearches: 5000,
    avgPrice: 24.99,
    opportunityLevel: 'Prime Gap',
    priceCategory: 'Mid-Tier',
    isEvergreen: true,
    coreNoun: 'food covers',
    analyzedProductsCount: 10,
    productsWithoutKeywordCount: 8,
    sampleTitles: ['Silicone Lids 6pk', 'Reusable Food Wrap']
  };

  it('dispatches webhooks concurrently with Promise.allSettled for dispatchBlueOceanGap', async () => {
    const testEndpoints: WebhookEndpoint[] = [
      {
        id: 'ep-1',
        name: 'Endpoint 1',
        url: 'https://hooks.zapier.com/sample/1',
        platform: 'zapier',
        enabled: true,
        events: { blueOceanGapFound: true, autoPilotPrimeGap: true, xrayHighRevenueOpportunity: false, stockoutRiskAlert: false },
        minViabilityThreshold: 70,
        minGapThreshold: 70,
        minVolumeThreshold: 1000,
        createdAt: Date.now()
      },
      {
        id: 'ep-2',
        name: 'Endpoint 2',
        url: 'https://hooks.zapier.com/sample/2',
        platform: 'slack',
        enabled: true,
        events: { blueOceanGapFound: true, autoPilotPrimeGap: true, xrayHighRevenueOpportunity: false, stockoutRiskAlert: false },
        minViabilityThreshold: 70,
        minGapThreshold: 70,
        minVolumeThreshold: 1000,
        createdAt: Date.now()
      },
      {
        id: 'ep-3',
        name: 'Endpoint 3',
        url: 'https://discord.com/api/webhooks/sample/3',
        platform: 'discord',
        enabled: true,
        events: { blueOceanGapFound: true, autoPilotPrimeGap: true, xrayHighRevenueOpportunity: false, stockoutRiskAlert: false },
        minViabilityThreshold: 70,
        minGapThreshold: 70,
        minVolumeThreshold: 1000,
        createdAt: Date.now()
      }
    ];

    saveWebhookEndpoints(testEndpoints);

    const startTime = Date.now();
    const logs = await dispatchBlueOceanGap(mockResult);
    const durationMs = Date.now() - startTime;

    expect(logs).toHaveLength(3);
    expect(logs.map(l => l.endpointId)).toEqual(['ep-1', 'ep-2', 'ep-3']);

    // Since each sample dispatch includes a simulated 380ms delay:
    // Sequential execution would take >= 380ms * 3 = 1140ms
    // Concurrent execution completes all 3 in ~380-600ms
    expect(durationMs).toBeLessThan(1000);
  });

  it('dispatches webhooks concurrently for dispatchAutoPilotPrimeGap', async () => {
    const testEndpoints: WebhookEndpoint[] = [
      {
        id: 'ap-1',
        name: 'AutoPilot Ep 1',
        url: 'https://hooks.zapier.com/sample/ap1',
        platform: 'zapier',
        enabled: true,
        events: { blueOceanGapFound: true, autoPilotPrimeGap: true, xrayHighRevenueOpportunity: false, stockoutRiskAlert: false },
        minViabilityThreshold: 70,
        minGapThreshold: 70,
        minVolumeThreshold: 1000,
        createdAt: Date.now()
      },
      {
        id: 'ap-2',
        name: 'AutoPilot Ep 2',
        url: 'https://discord.com/api/webhooks/sample/ap2',
        platform: 'discord',
        enabled: true,
        events: { blueOceanGapFound: true, autoPilotPrimeGap: true, xrayHighRevenueOpportunity: false, stockoutRiskAlert: false },
        minViabilityThreshold: 70,
        minGapThreshold: 70,
        minVolumeThreshold: 1000,
        createdAt: Date.now()
      }
    ];

    saveWebhookEndpoints(testEndpoints);

    const logs = await dispatchAutoPilotPrimeGap(mockResult, 'Kitchen & Dining');
    expect(logs).toHaveLength(2);
    expect(logs[0].requestPayload.data.keyword).toBe('organic silicone food covers');
  });

  it('filters endpoints according to threshold criteria before dispatching', async () => {
    const testEndpoints: WebhookEndpoint[] = [
      {
        id: 'ep-pass',
        name: 'Passing Thresholds Endpoint',
        url: 'https://hooks.zapier.com/sample/pass',
        platform: 'zapier',
        enabled: true,
        events: { blueOceanGapFound: true, autoPilotPrimeGap: false, xrayHighRevenueOpportunity: false, stockoutRiskAlert: false },
        minViabilityThreshold: 70,
        minGapThreshold: 70,
        minVolumeThreshold: 1000,
        createdAt: Date.now()
      },
      {
        id: 'ep-fail',
        name: 'High Threshold Endpoint',
        url: 'https://hooks.zapier.com/sample/fail',
        platform: 'zapier',
        enabled: true,
        events: { blueOceanGapFound: true, autoPilotPrimeGap: false, xrayHighRevenueOpportunity: false, stockoutRiskAlert: false },
        minViabilityThreshold: 95, // mockResult viability is 85
        minGapThreshold: 70,
        minVolumeThreshold: 1000,
        createdAt: Date.now()
      }
    ];

    saveWebhookEndpoints(testEndpoints);

    const logs = await dispatchBlueOceanGap(mockResult);
    expect(logs).toHaveLength(1);
    expect(logs[0].endpointId).toBe('ep-pass');
  });
});
