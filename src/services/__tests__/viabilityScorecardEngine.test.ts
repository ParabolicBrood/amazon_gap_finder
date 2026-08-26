// src/services/__tests__/viabilityScorecardEngine.test.ts
import { describe, it, expect } from 'vitest';
import { calculateViabilityScorecard, SCORECARD_MODEL_VERSION } from '../viabilityScorecardEngine';

describe('Viability Scorecard Engine (v3.0.0-scorecard)', () => {
  it('1. Calculates 7-dimension score correctly for prime gap input', () => {
    const res = calculateViabilityScorecard({
      searchVolume: 25000,
      notInTitlePercent: 80,
      avgPrice: 34.99,
      top3ReviewMoat: 450,
      reviewDefectCount: 4,
      isEvergreen: true,
      searchVolumeConfidence: 'High',
      sourceStream: 'observed-import'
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

  it('5. Provides comprehensive explainability output with input sources and point deltas', () => {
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
});
