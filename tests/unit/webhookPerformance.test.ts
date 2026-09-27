// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { dispatchAutoPilotPrimeGap, saveWebhookEndpoints, WebhookEndpoint } from '../../src/services/webhookService';
import { BlueOceanKeywordResult } from '../../src/types';

describe('Webhook Concurrent Dispatch Performance Suite', () => {
  const dummyResult: BlueOceanKeywordResult = {
    keyword: 'organic garlic press',
    viabilityScore: 85,
    notInTitlePercent: 80,
    estimatedMonthlySearches: 5000,
    estimatedSearchFrequencyRank: 12000,
    avgPrice: 24.99,
    opportunityLevel: 'Prime Gap',
    priceCategory: 'Mid-Range ($15 - $35)',
    isEvergreen: true,
    coreNoun: 'garlic press',
    analyzedProductsCount: 10,
    productsWithoutKeywordCount: 8,
    sampleTitles: ['Garlic Press Rocker', 'Stainless Steel Slicer']
  };

  const sampleEndpoints: WebhookEndpoint[] = [
    {
      id: 'ep-1',
      name: 'Sample Endpoint 1',
      url: 'https://hooks.zapier.com/hooks/catch/sample/1',
      platform: 'zapier',
      enabled: true,
      events: { autoPilotPrimeGap: true, blueOceanGapFound: false, xrayHighRevenueOpportunity: false, stockoutRiskAlert: false },
      minViabilityThreshold: 70,
      minGapThreshold: 70,
      minVolumeThreshold: 1000,
      createdAt: Date.now()
    },
    {
      id: 'ep-2',
      name: 'Sample Endpoint 2',
      url: 'https://hooks.zapier.com/hooks/catch/sample/2',
      platform: 'zapier',
      enabled: true,
      events: { autoPilotPrimeGap: true, blueOceanGapFound: false, xrayHighRevenueOpportunity: false, stockoutRiskAlert: false },
      minViabilityThreshold: 70,
      minGapThreshold: 70,
      minVolumeThreshold: 1000,
      createdAt: Date.now()
    },
    {
      id: 'ep-3',
      name: 'Sample Endpoint 3',
      url: 'https://hooks.zapier.com/hooks/catch/sample/3',
      platform: 'zapier',
      enabled: true,
      events: { autoPilotPrimeGap: true, blueOceanGapFound: false, xrayHighRevenueOpportunity: false, stockoutRiskAlert: false },
      minViabilityThreshold: 70,
      minGapThreshold: 70,
      minVolumeThreshold: 1000,
      createdAt: Date.now()
    }
  ];

  beforeEach(() => {
    saveWebhookEndpoints(sampleEndpoints);
  });

  it('dispatches webhooks to all qualified endpoints and returns logs', async () => {
    const startTime = Date.now();
    const logs = await dispatchAutoPilotPrimeGap(dummyResult, 'Kitchen & Dining');
    const durationMs = Date.now() - startTime;

    expect(logs.length).toBe(3);
    expect(logs[0].status).toBe('simulated');
    expect(logs[1].status).toBe('simulated');
    expect(logs[2].status).toBe('simulated');

    console.log(`dispatchAutoPilotPrimeGap baseline duration: ${durationMs}ms for 3 endpoints`);
  });
});
