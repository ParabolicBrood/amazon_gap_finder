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

    expect(base.organic.searchVolume).toBe(25000);
    expect(base.organic.clicks).toBeGreaterThan(0);
    expect(base.organic.units).toBeGreaterThan(0);
    expect(base.organic.revenue).toBeGreaterThan(0);
    expect(base.paid.adSpend).toBeGreaterThan(0);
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
    const matureAssumptions: FunnelAssumptions = { ...sampleAssumptions, productAgeMonths: 12 };

    const launchAnalysis = generateRevenueFunnelAnalysis(launchAssumptions);
    const matureAnalysis = generateRevenueFunnelAnalysis(matureAssumptions);

    expect(launchAnalysis.scenarios.p50_baseline.totalUnits)
      .toBeLessThan(matureAnalysis.scenarios.p50_baseline.totalUnits);
    expect(launchAnalysis.scenarios.p50_baseline.lifecyclePhase).toContain('Launch');
    expect(matureAnalysis.scenarios.p50_baseline.lifecyclePhase).toContain('Mature');
  });

  it('4. Computes proper break-even CPC and conversion rate thresholds', () => {
    const analysis = generateRevenueFunnelAnalysis(sampleAssumptions);
    expect(analysis.breakEvenCpc).toBeGreaterThan(0);
    expect(analysis.breakEvenConversionRatePct).toBeGreaterThan(0);
    expect(analysis.maxAllowableCpc).toBeLessThan(analysis.breakEvenCpc);
  });

  it('5. Handles no-data / zero search volume behavior gracefully without NaN errors', () => {
    const zeroAssumptions: FunnelAssumptions = {
      ...sampleAssumptions,
      monthlySearchVolume: 0,
      isSearchVolumeObserved: false
    };

    const analysis = generateRevenueFunnelAnalysis(zeroAssumptions);
    const base = analysis.scenarios.p50_baseline;

    expect(base.totalUnits).toBe(0);
    expect(base.totalRevenue).toBe(0);
    expect(base.totalContributionProfit).toBe(0); // zero units -> zero profit
    expect(base.metadataTags.searchVolumeSource).toContain('Estimated');
  });
});
