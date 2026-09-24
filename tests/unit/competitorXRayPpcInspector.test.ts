import { describe, it, expect, beforeEach } from 'vitest';
import { generateCompetitorXRayAnalysis, resetXRayAnalysisCache } from '../../src/services/xrayIntelligence';
import { calculatePPCIntelligence, CATEGORY_CONVERSION_BENCHMARKS, resetPpcIntelligenceCache } from '../../src/services/ppcIntelligence';

describe('Competitor X-Ray & PPC Inspector Live Data Aggregation', () => {
  beforeEach(() => {
    resetXRayAnalysisCache();
    resetPpcIntelligenceCache();
  });
  it('computes Organic vs Sponsored SERP slot density correctly from Top 10 items', () => {
    const xrayData = generateCompetitorXRayAnalysis('matcha whisk set', 'Home & Kitchen', 24.99);

    expect(xrayData.items.length).toBe(10);
    expect(xrayData.serpSlotDensity).toBeDefined();
    expect(xrayData.serpSlotDensity.organicCount + xrayData.serpSlotDensity.sponsoredCount).toBe(10);
    expect(xrayData.serpSlotDensity.organicRatioPct + xrayData.serpSlotDensity.sponsoredRatioPct).toBe(100);
  });

  it('calculates competitor listing asset gaps and summaries accurately', () => {
    const xrayData = generateCompetitorXRayAnalysis('pickleball paddle', 'Sports & Outdoors', 39.99);

    expect(xrayData.assetGapSummary).toBeDefined();
    expect(xrayData.assetGapSummary.missingVideoPct).toBeGreaterThanOrEqual(0);
    expect(xrayData.assetGapSummary.missingVideoPct).toBeLessThanOrEqual(100);

    const firstItem = xrayData.items[0];
    expect(firstItem.assetGaps).toBeDefined();
    expect(Array.isArray(firstItem.assetGaps)).toBe(true);

    if (!firstItem.hasVideo) {
      expect(firstItem.assetGaps).toContain('Missing Video');
    }
    if (firstItem.imagesCount < 6) {
      expect(firstItem.assetGaps).toContain('<6 Images');
    }
  });

  it('calculates PPC bid ranges using category conversion benchmarks', () => {
    const category = 'Beauty & Personal Care';
    const benchmarkCvr = CATEGORY_CONVERSION_BENCHMARKS[category];
    expect(benchmarkCvr).toBe(0.145);

    const ppcData = calculatePPCIntelligence('hyaluronic acid serum', 25000, 19.99, 35, 450, 4.4, category);

    expect(ppcData.suggestedExactBid).toBeGreaterThan(0);
    expect(ppcData.broadBid).toBeLessThan(ppcData.suggestedExactBid);
    expect(ppcData.phraseBid).toBeLessThan(ppcData.suggestedExactBid);
    expect(ppcData.minTopSearchBid).toBeLessThan(ppcData.maxTopSearchBid);
    expect(ppcData.breakEvenCPC).toBeGreaterThan(0);
    expect(ppcData.estimatedConversionRate).toBeGreaterThan(0.05);
  });

  it('leverages memoization cache for X-Ray analysis and PPC intelligence queries', () => {
    const res1 = generateCompetitorXRayAnalysis('organic matcha green tea', 'Home & Kitchen', 29.99);
    const res2 = generateCompetitorXRayAnalysis('organic matcha green tea', 'Home & Kitchen', 29.99);

    // Warm cache lookup should return same cached object reference
    expect(res2).toBe(res1);

    resetXRayAnalysisCache();
    const res3 = generateCompetitorXRayAnalysis('organic matcha green tea', 'Home & Kitchen', 29.99);
    // After reset, a new object is created
    expect(res3).not.toBe(res1);
    expect(res3.searchQuery).toBe(res1.searchQuery);

    const ppc1 = calculatePPCIntelligence('organic matcha green tea', 12000, 29.99, 32, 300, 4.5, 'Home & Kitchen');
    const ppc2 = calculatePPCIntelligence('organic matcha green tea', 12000, 29.99, 32, 300, 4.5, 'Home & Kitchen');

    expect(ppc2).toBe(ppc1);

    resetPpcIntelligenceCache();
    const ppc3 = calculatePPCIntelligence('organic matcha green tea', 12000, 29.99, 32, 300, 4.5, 'Home & Kitchen');
    expect(ppc3).not.toBe(ppc1);
    expect(ppc3.keywordDifficultyScore).toBe(ppc1.keywordDifficultyScore);
  });
});
