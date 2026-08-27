// src/services/__tests__/revenueFunnelEngine.test.ts
import { describe, it, expect } from 'vitest';
import { generateRevenueFunnelAnalysis, FunnelAssumptions } from '../revenueFunnelEngine';

describe('Transparent Revenue & PPC Funnel Engine (v3.0.0-funnel)', () => {
  const sampleAssumptions: FunnelAssumptions = {
    productTitle: 'Silicone Puck Screen Holder',
    category: 'Home & Kitchen',
    marketplace: 'US',
    currency: 'USD',
    monthlySearchVolume: 25000,
    isSearchVolumeObserved: true,
    productAgeMonths: 8, // Mature ranking
    sellingPrice: 29.99,
    landedCostPerUnit: 5.50,
    amazonFeesPerUnit: 9.20,
    returnAndOtherCostPerUnit: 1.10,
    organicClickSharePct: 35.0,
    organicCtrPct: 14.0,
    organicCvrPct: 12.0,
    paidClickSharePct: 20.0,
    paidCtrPct: 8.5,
    paidCvrPct: 9.5,
    targetCpc: 0.85,
    seasonalityMultiplier: 1.0,
    historicalCalibrationFactor: 1.0
  };

  it('1. Calculates funnel math accurately across stages (Searches -> Clicks -> Units -> Revenue -> Profit)', () => {
    const analysis = generateRevenueFunnelAnalysis(sampleAssumptions);
    const base = analysis.scenarios.p50_baseline;

    // Organic: 25000 * 0.35 * 0.14 = 1225 clicks. 1225 * 0.12 = 147 units.
    expect(base.organic.searchVolume).toBe(25000);
    expect(base.organic.clicks).toBe(1225);
    expect(base.organic.units).toBe(147);
    expect(base.organic.revenue).toBe(Math.round(147 * 29.99 * 100) / 100);

    // Paid: 25000 * 0.20 * 0.085 = 425 clicks. 425 * 0.095 = 40 units.
    expect(base.paid.clicks).toBe(425);
    expect(base.paid.units).toBe(40);
    expect(base.paid.adSpend).toBe(Math.round(425 * 0.85 * 100) / 100);

    // Total: 147 + 40 = 187 units
    expect(base.totalUnits).toBe(187);
    expect(base.totalRevenue).toBe(Math.round((base.organic.revenue + base.paid.revenue) * 100) / 100);
    expect(base.totalContributionProfit).toBeDefined();
  });

  it('2. Enforces strict probability bounds (P10 Bearish <= P50 Baseline <= P90 Bullish)', () => {
    const analysis = generateRevenueFunnelAnalysis(sampleAssumptions);
    const p10 = analysis.scenarios.p10_bearish;
    const p50 = analysis.scenarios.p50_baseline;
    const p90 = analysis.scenarios.p90_bullish;

    expect(p10.totalUnits).toBeLessThanOrEqual(p50.totalUnits);
    expect(p50.totalUnits).toBeLessThanOrEqual(p90.totalUnits);

    expect(p10.totalRevenue).toBeLessThanOrEqual(p50.totalRevenue);
    expect(p50.totalRevenue).toBeLessThanOrEqual(p90.totalRevenue);

    expect(p10.totalContributionProfit).toBeLessThanOrEqual(p50.totalContributionProfit);
    expect(p50.totalContributionProfit).toBeLessThanOrEqual(p90.totalContributionProfit);
  });

  it('3. Respects product age lifecycle phases (Launch ramp vs Mature ranking)', () => {
    const launchAssumptions: FunnelAssumptions = { ...sampleAssumptions, productAgeMonths: 1 };
    const stabilizationAssumptions: FunnelAssumptions = { ...sampleAssumptions, productAgeMonths: 5 };
    const matureAssumptions: FunnelAssumptions = { ...sampleAssumptions, productAgeMonths: 12 };

    const launchAnalysis = generateRevenueFunnelAnalysis(launchAssumptions);
    const stabAnalysis = generateRevenueFunnelAnalysis(stabilizationAssumptions);
    const matureAnalysis = generateRevenueFunnelAnalysis(matureAssumptions);

    expect(launchAnalysis.scenarios.p50_baseline.organic.units)
      .toBeLessThan(stabAnalysis.scenarios.p50_baseline.organic.units);
    expect(stabAnalysis.scenarios.p50_baseline.organic.units)
      .toBeLessThan(matureAnalysis.scenarios.p50_baseline.organic.units);

    expect(launchAnalysis.scenarios.p50_baseline.lifecyclePhase).toContain('Launch');
    expect(stabAnalysis.scenarios.p50_baseline.lifecyclePhase).toContain('Stabilization');
    expect(matureAnalysis.scenarios.p50_baseline.lifecyclePhase).toContain('Mature');
  });

  it('4. Computes proper break-even CPC and conversion rate thresholds', () => {
    const analysis = generateRevenueFunnelAnalysis(sampleAssumptions);
    // Margin per unit = 29.99 - (5.50 + 9.20 + 1.10) = 14.19
    // Paid CVR = 9.5%
    // Break-even CPC = 14.19 * 0.095 = 1.35
    expect(analysis.breakEvenCpc).toBe(1.35);
    expect(analysis.maxAllowableCpc).toBe(Math.round(1.35 * 0.85 * 100) / 100);
    expect(analysis.breakEvenConversionRatePct).toBeGreaterThan(0);
  });

  it('5. Handles zero search volume, negative margins, and invalid inputs gracefully without NaN errors', () => {
    const zeroAssumptions: FunnelAssumptions = {
      ...sampleAssumptions,
      monthlySearchVolume: 0,
      isSearchVolumeObserved: false
    };

    const zeroAnalysis = generateRevenueFunnelAnalysis(zeroAssumptions);
    const base = zeroAnalysis.scenarios.p50_baseline;

    expect(base.totalUnits).toBe(0);
    expect(base.totalRevenue).toBe(0);
    expect(base.totalContributionProfit).toBe(0);
    expect(base.metadataTags.searchVolumeSource).toContain('Estimated');

    const invalidAssumptions: FunnelAssumptions = {
      ...sampleAssumptions,
      monthlySearchVolume: NaN,
      sellingPrice: -10,
      landedCostPerUnit: 100, // Makes contribution margin negative
      targetCpc: NaN,
      organicClickSharePct: 200 // Exceeds 100%
    };

    const invalidAnalysis = generateRevenueFunnelAnalysis(invalidAssumptions);
    expect(invalidAnalysis.scenarios.p50_baseline.totalUnits).toBeGreaterThanOrEqual(0);
    expect(isNaN(invalidAnalysis.scenarios.p50_baseline.totalRevenue)).toBe(false);
    expect(isNaN(invalidAnalysis.scenarios.p50_baseline.totalContributionProfit)).toBe(false);
    expect(isNaN(invalidAnalysis.breakEvenCpc)).toBe(false);
  });
});
