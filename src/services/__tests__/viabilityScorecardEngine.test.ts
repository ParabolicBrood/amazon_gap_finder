// src/services/__tests__/viabilityScorecardEngine.test.ts
import { describe, it, expect } from 'vitest';
import {
  calculateViabilityScorecard,
  calculateBrandHHI,
  calculateSellerFulfillmentShare,
  SCORECARD_MODEL_VERSION
} from '../viabilityScorecardEngine';

describe('Viability Scorecard Engine (v3.0.0-scorecard)', () => {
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

  it('2. Applies uncertainty penalty (caps score at 75) for low-confidence heuristic estimates', () => {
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

  it('3. Produces explicit incomplete score and warnings when mandatory data is missing', () => {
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

  it('4. Supports user-configurable weighting profiles', () => {
    const defaultRes = calculateViabilityScorecard({
      searchVolume: 12000,
      notInTitlePercent: 65,
      avgPrice: 30.00,
      profileName: 'default'
    });

    const highMarginRes = calculateViabilityScorecard({
      searchVolume: 12000,
      notInTitlePercent: 65,
      avgPrice: 30.00,
      profileName: 'high-margin-niche'
    });

    const conservativeRes = calculateViabilityScorecard({
      searchVolume: 12000,
      notInTitlePercent: 65,
      avgPrice: 30.00,
      profileName: 'conservative-private-label'
    });

    expect(defaultRes.profileName).toBe('default');
    expect(highMarginRes.profileName).toBe('high-margin-niche');
    expect(conservativeRes.profileName).toBe('conservative-private-label');
    // Different weighting profiles produce distinct score structures
    expect(highMarginRes.overallScore).not.toBe(conservativeRes.overallScore);
  });

  it('5. Penalizes high review moats (500+ revs) so overall score is capped at <=68', () => {
    const res = calculateViabilityScorecard({
      searchVolume: 35000,
      notInTitlePercent: 85,
      avgPrice: 40.00,
      top3ReviewMoat: 800, // High (500+ revs) moat
      reviewDefectCount: 4,
      isEvergreen: true
    });

    expect(res.overallScore).toBeLessThanOrEqual(68);
    expect(res.missingEvidenceWarnings.some(w => w.includes('Competitor Moat Penalty'))).toBe(true);
  });

  it('6. Provides comprehensive explainability output with input sources and point deltas', () => {
    const res = calculateViabilityScorecard({
      searchVolume: 18000,
      notInTitlePercent: 75,
      avgPrice: 40.00,
      top3ReviewMoat: 800,
      reviewDefectCount: 3
    });

    expect(res.explanations.length).toBe(7);
    res.explanations.forEach(exp => {
      expect(exp.dimensionKey).toBeDefined();
      expect(exp.dimensionLabel).toBeDefined();
      expect(exp.inputs.length).toBeGreaterThan(0);
      expect(exp.inputs[0].source).toBeDefined();
      expect(exp.inputs[0].confidence).toBeDefined();
      expect(typeof exp.inputs[0].pointsDelta).toBe('number');
    });
  });

  describe('Herfindahl-Hirschman Index (HHI) for Brand Monopoly', () => {
    it('calculates HHI < 1,500 for highly fragmented markets', () => {
      const items = [
        { brand: 'Brand A', revenue: 1000 },
        { brand: 'Brand B', revenue: 1000 },
        { brand: 'Brand C', revenue: 1000 },
        { brand: 'Brand D', revenue: 1000 },
        { brand: 'Brand E', revenue: 1000 },
        { brand: 'Brand F', revenue: 1000 },
        { brand: 'Brand G', revenue: 1000 },
        { brand: 'Brand H', revenue: 1000 },
        { brand: 'Brand I', revenue: 1000 },
        { brand: 'Brand J', revenue: 1000 },
      ]; // 10 brands, 10% each -> 10 * 10^2 = 1,000

      const result = calculateBrandHHI(items);
      expect(result.hhi).toBe(1000);
      expect(result.classification).toBe('Highly Fragmented');
      expect(result.isHighRisk).toBe(false);
    });

    it('calculates 1,500 <= HHI <= 2,500 for moderately concentrated markets', () => {
      const items = [
        { brand: 'Brand A', revenue: 4000 }, // 40% -> 1600
        { brand: 'Brand B', revenue: 2000 }, // 20% -> 400
        { brand: 'Brand C', revenue: 2000 }, // 20% -> 400
        { brand: 'Brand D', revenue: 2000 }, // 20% -> 400
      ]; // Total HHI = 2800? Wait: 40^2 + 20^2 + 20^2 + 20^2 = 1600 + 400 + 400 + 400 = 2800 (>2500)
      // Let's adjust to get between 1500 and 2500:
      // 30%, 30%, 20%, 20% -> 900 + 900 + 400 + 400 = 2600 (>2500)
      // 30%, 25%, 25%, 20% -> 900 + 625 + 625 + 400 = 2550
      // 30%, 25%, 20%, 15%, 10% -> 900 + 625 + 400 + 225 + 100 = 2250
      const itemsModerate = [
        { brand: 'Brand A', revenue: 3000 }, // 30%
        { brand: 'Brand B', revenue: 2500 }, // 25%
        { brand: 'Brand C', revenue: 2000 }, // 20%
        { brand: 'Brand D', revenue: 1500 }, // 15%
        { brand: 'Brand E', revenue: 1000 }, // 10%
      ];

      const result = calculateBrandHHI(itemsModerate);
      expect(result.hhi).toBe(2250);
      expect(result.classification).toBe('Moderately Concentrated');
      expect(result.isHighRisk).toBe(false);
    });

    it('calculates HHI > 2,500 for dominated high-risk markets', () => {
      const items = [
        { brand: 'MegaBrand Alpha', revenue: 6000 }, // 60% -> 3600
        { brand: 'MegaBrand Beta', revenue: 3000 },  // 30% -> 900
        { brand: 'Small Player', revenue: 1000 },    // 10% -> 100
      ]; // Total HHI = 4600

      const result = calculateBrandHHI(items);
      expect(result.hhi).toBe(4600);
      expect(result.classification).toBe('Dominated / High Risk');
      expect(result.isHighRisk).toBe(true);
    });
  });

  describe('Seller Fulfillment Distribution (FBA vs FBM vs Amazon 1P)', () => {
    it('correctly computes fulfillment percentages', () => {
      const items = [
        { fulfillment: 'FBA', salesVolume: 50 },
        { fulfillment: 'FBA', salesVolume: 30 },
        { fulfillment: 'FBM', salesVolume: 10 },
        { fulfillment: 'Amazon', salesVolume: 10 },
      ]; // Total 100: FBA 80%, FBM 10%, 1P 10%

      const result = calculateSellerFulfillmentShare(items);
      expect(result.fbaPercent).toBe(80);
      expect(result.fbmPercent).toBe(10);
      expect(result.amazon1pPercent).toBe(10);
      expect(result.isAmazon1PRisk).toBe(false);
      expect(result.riskAlertMessage).toBeUndefined();
    });

    it('triggers instant risk alert when Amazon 1P occupies >40% of sales velocity', () => {
      const items = [
        { fulfillment: 'Amazon', salesVolume: 50 }, // 50%
        { fulfillment: 'FBA', salesVolume: 30 },    // 30%
        { fulfillment: 'FBM', salesVolume: 20 },    // 20%
      ];

      const result = calculateSellerFulfillmentShare(items);
      expect(result.amazon1pPercent).toBe(50);
      expect(result.isAmazon1PRisk).toBe(true);
      expect(result.riskAlertMessage).toContain('Instant Risk Alert');
      expect(result.riskAlertMessage).toContain('50% (>40%)');
    });
  });
});
