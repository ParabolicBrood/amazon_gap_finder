// tests/unit/viabilityScorecardEngine.test.ts
import { describe, it, expect } from 'vitest';
import {
  calculateViabilityScorecard,
  calculateBrandHHI,
  calculateSellerFulfillmentShare,
  SCORECARD_MODEL_VERSION
} from '../../src/services/viabilityScorecardEngine';
import { analyzeBlueOceanKeyword, classifyOpportunity } from '../../src/services/blueOceanMethodEngine';
import { isRecognizedBigBrand } from '../../src/services/titleIntentParser';
import { evaluatePathBRegulatoryGate } from '../../src/services/pathBRegulatoryFilter';
import { DemoFixtureSERPProvider, LicensedApiSERPProvider } from '../../src/services/serpSnapshotEngine';

describe('Viability Scorecard Engine & Status Alignment (tests/unit/viabilityScorecardEngine.test.ts)', () => {
  it('1. Calculates 7-dimension score correctly for prime gap input', () => {
    const res = calculateViabilityScorecard({
      searchVolume: 25000,
      notInTitlePercent: 80,
      avgPrice: 34.99,
      top3ReviewMoat: 450,
      reviewDefectCount: 4,
      isEvergreen: true,
      searchVolumeConfidence: 'High'
    });

    expect(res.isComplete).toBe(true);
    expect(res.overallScore).toBeGreaterThanOrEqual(80);
    expect(res.opportunityTier).toBe('Prime Gap');
    expect(res.dimensions.demandConfidence).toBeDefined();
    expect(res.dimensions.marketAccessibility).toBeDefined();
    expect(res.dimensions.relevancyGap).toBeDefined();
    expect(res.dimensions.reviewDefectOpportunity).toBeDefined();
    expect(res.dimensions.financialViability).toBeDefined();
    expect(res.dimensions.trendSeasonalityRisk).toBeDefined();
    expect(res.dimensions.operationalComplianceRisk).toBeDefined();
    expect(res.modelVersion).toBe(SCORECARD_MODEL_VERSION);
  });

  it('2. Status Alignment: Score >= 70 AND Not In Title % >= 70% forces Prime Gap and 🎯 PRIME GAP FOUND / 🎯 GAP FOUND', () => {
    const res = calculateViabilityScorecard({
      searchVolume: 2800,
      notInTitlePercent: 85,
      avgPrice: 32.50,
      top3ReviewMoat: 350,
      reviewDefectCount: 3,
      isEvergreen: true
    });

    expect(res.overallScore).toBeGreaterThanOrEqual(70);
    expect(res.opportunityTier).toBe('Prime Gap');
    expect(res.statusBadge).toBe('🎯 PRIME GAP FOUND');

    const kwResNoSugar = analyzeBlueOceanKeyword('carnivore electrolytes no sugar');
    expect(kwResNoSugar.notInTitlePercent).toBeGreaterThanOrEqual(70);
    expect(kwResNoSugar.viabilityScore).toBeGreaterThanOrEqual(70);
    expect(kwResNoSugar.status).toBe('🎯 GAP FOUND');
    expect(kwResNoSugar.opportunityLevel).toBe('Prime Gap');

    const kwResUnflavored = analyzeBlueOceanKeyword('carnivore electrolytes unflavored');
    expect(kwResUnflavored.notInTitlePercent).toBeGreaterThanOrEqual(70);
    expect(kwResUnflavored.viabilityScore).toBeGreaterThanOrEqual(70);
    expect(kwResUnflavored.status).toBe('🎯 GAP FOUND');
    expect(kwResUnflavored.opportunityLevel).toBe('Prime Gap');
  });

  it('3. Status Alignment: Only assigns ⚠️ SATURATED if Not In Title % < 30% OR Top 3 Review Barrier > 1,500', () => {
    // Case A: High Title Vacancy (85%) & Moderate Moat (350 revs) must NOT be Saturated
    const kwResHighGap = analyzeBlueOceanKeyword('carnivore electrolytes no sugar');
    expect(kwResHighGap.status).not.toBe('⚠️ SATURATED');

    // Case B: Low Title Vacancy (<30%) should be Saturated
    const saturatedClassification = classifyOpportunity(50, 20, 3000, 5, 200);
    expect(saturatedClassification.status).toBe('⚠️ SATURATED');

    // Case C: High Review Barrier (>1,500 revs) should be Saturated
    const highMoatClassification = classifyOpportunity(75, 60, 5000, 2, 2500);
    expect(highMoatClassification.status).toBe('⚠️ SATURATED');
  });

  it('4. Proportional Scoring: Does not zero-clamp medium demand keywords (>1,000/mo volume)', () => {
    const capsRes = analyzeBlueOceanKeyword('carnivore electrolytes capsules');
    expect(capsRes.estimatedMonthlySearches).toBeGreaterThan(1000);
    expect(capsRes.viabilityScore).toBeGreaterThan(0);
    expect(capsRes.viabilityScore).toBeGreaterThanOrEqual(50);
    expect(capsRes.status).not.toBe('❌ LOW DEMAND');
    expect(capsRes.regulatoryGate?.isPurged).toBe(false);
    expect(capsRes.regulatoryGate?.classification).toBe('Path A (Dietary Supplement / FDA Gated)');
  });

  it('5. Trademark Purge: Identifies and purges lmnt and dr berg terms', () => {
    expect(isRecognizedBigBrand('carnivore electrolytes lmnt')).toBe(true);
    expect(isRecognizedBigBrand('berberine tea dr berg')).toBe(true);
    expect(isRecognizedBigBrand("berberine tea dr. berg's")).toBe(true);

    const resLmnt = evaluatePathBRegulatoryGate('carnivore electrolytes lmnt');
    expect(resLmnt.isPurged).toBe(true);
    expect(resLmnt.purgeReason).toContain('trademarked brand');

    const resBerg = evaluatePathBRegulatoryGate('berberine tea dr berg');
    expect(resBerg.isPurged).toBe(true);
    expect(resBerg.purgeReason).toContain('trademarked brand');
  });

  it('6. Synthetic Mock Boundary: Marks demo fixture SERP collections with isMockFallback = true', async () => {
    const demoProvider = new DemoFixtureSERPProvider();
    const snapshot = await demoProvider.fetchSnapshot('test keyword');
    expect(snapshot.isMockFallback).toBe(true);

    const licensedProvider = new LicensedApiSERPProvider();
    const licensedSnapshot = await licensedProvider.fetchSnapshot('test keyword');
    expect(licensedSnapshot.isMockFallback).toBe(false);

    const fallbackAnalysis = analyzeBlueOceanKeyword('sample query without live serp');
    expect(fallbackAnalysis.isMockFallback).toBe(true);
    expect(fallbackAnalysis.sampleTitles[0].isMockFallback).toBe(true);
  });

  it('7. Applies uncertainty penalty (caps score at 75) for low-confidence heuristic estimates', () => {
    const res = calculateViabilityScorecard({
      searchVolume: 50000,
      notInTitlePercent: 90,
      avgPrice: 45.00,
      top3ReviewMoat: 100,
      reviewDefectCount: 5,
      searchVolumeConfidence: 'Low',
      sourceStream: 'heuristic-fallback'
    });

    expect(res.isConfidenceCapped).toBe(true);
    expect(res.overallScore).toBeLessThanOrEqual(75);
    expect(res.opportunityTier).not.toBe('Prime Gap');
    expect(res.missingEvidenceWarnings.some(w => w.includes('Uncertainty Penalty'))).toBe(true);
  });

  it('8. Produces explicit incomplete score and warnings when mandatory data is missing', () => {
    const res = calculateViabilityScorecard({
      searchVolume: undefined,
      avgPrice: undefined,
      notInTitlePercent: undefined
    });

    expect(res.isComplete).toBe(false);
    expect(res.opportunityTier).toBe('Incomplete Data');
    expect(res.overallScore).toBeLessThanOrEqual(40);
    expect(res.missingEvidenceWarnings.length).toBeGreaterThan(0);
  });

  describe('Herfindahl-Hirschman Index (HHI) & Fulfillment Distribution', () => {
    it('calculates HHI < 1,500 for highly fragmented markets', () => {
      const items = Array.from({ length: 10 }, (_, i) => ({ brand: `Brand ${i}`, revenue: 1000 }));
      const result = calculateBrandHHI(items);
      expect(result.hhi).toBe(1000);
      expect(result.classification).toBe('Highly Fragmented');
    });

    it('triggers instant risk alert when Amazon 1P occupies >40% of sales velocity', () => {
      const items = [
        { fulfillment: 'Amazon', salesVolume: 50 },
        { fulfillment: 'FBA', salesVolume: 30 },
        { fulfillment: 'FBM', salesVolume: 20 },
      ];
      const result = calculateSellerFulfillmentShare(items);
      expect(result.amazon1pPercent).toBe(50);
      expect(result.isAmazon1PRisk).toBe(true);
    });
  });
});
