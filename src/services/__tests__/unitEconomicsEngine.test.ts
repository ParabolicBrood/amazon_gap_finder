// src/services/__tests__/unitEconomicsEngine.test.ts
import { describe, it, expect } from 'vitest';
import { 
  evaluateScenario, 
  generateUnitEconomicsAnalysis, 
  calculateFbaPickPackFee, 
  FEE_SCHEDULE_VERSION,
  UnitEconomicsAssumptions 
} from '../unitEconomicsEngine';

describe('Transparent Unit-Economics Scenario Planner Engine', () => {
  const sampleAssumptions: UnitEconomicsAssumptions = {
    productTitle: 'Silicone Puck Screen Holder',
    category: 'Home & Kitchen',
    marketplace: 'US',
    currency: 'USD',
    retailPrice: 29.99,
    discountOrCouponPct: 5,
    cogsFOB: 4.50,
    inspectionRatePerUnit: 0.20,
    defectScrapAllowancePct: 2.0,
    packagingCost: 0.35,
    prepFee: 0.15,
    weightLbs: 0.85,
    dimensions: { length: 9, width: 6, height: 2.5 },
    inboundShippingRatePerLb: 2.20,
    dutyTariffPct: 7.5,
    inboundPlacementFee: 0.30,
    referralFeePct: 15.0,
    monthlyStorageFeePerUnit: 0.18,
    removalDisposalBufferPerUnit: 0.05,
    returnRatePct: 3.5,
    returnProcessingCost: 1.50,
    targetPpcCpc: 0.85,
    targetConversionRatePct: 12.0,
    targetTacosPct: 10.0,
    inventoryFinancingInterestPct: 8.0,
    initialOrderQty: 500,
    monthlySalesVolume: 600,
    sourceLabel: 'Supplier Quotation + Amazon Fee Schedule',
    freshnessTimestamp: Date.now(),
    confidence: 'High'
  };

  it('1. Calculates FBA pick & pack fee tiers correctly based on weight and dimensions', () => {
    const small = calculateFbaPickPackFee(0.4, { length: 6, width: 4, height: 1 });
    expect(small.fee).toBe(3.22);

    const standard = calculateFbaPickPackFee(0.85, { length: 9, width: 6, height: 2.5 });
    expect(standard.fee).toBe(3.86);

    const heavy = calculateFbaPickPackFee(2.5, { length: 12, width: 8, height: 4 });
    expect(heavy.fee).toBe(5.40);
  });

  it('2. Evaluates conservative, base, and optimistic scenarios with appropriate risk adjustments', () => {
    const conservative = evaluateScenario(sampleAssumptions, 'conservative');
    const base = evaluateScenario(sampleAssumptions, 'base');
    const optimistic = evaluateScenario(sampleAssumptions, 'optimistic');

    expect(conservative.scenarioName).toBe('conservative');
    expect(base.scenarioName).toBe('base');
    expect(optimistic.scenarioName).toBe('optimistic');

    // Optimistic profit should exceed base, base profit should exceed conservative
    expect(optimistic.contributionProfitPerUnit).toBeGreaterThan(base.contributionProfitPerUnit);
    expect(base.contributionProfitPerUnit).toBeGreaterThan(conservative.contributionProfitPerUnit);
    expect(conservative.feeScheduleVersion).toBe(FEE_SCHEDULE_VERSION);
  });

  it('3. Computes break-even metrics and cash required for initial order', () => {
    const base = evaluateScenario(sampleAssumptions, 'base');

    expect(base.breakEvenSellingPrice).toBeGreaterThan(0);
    expect(base.breakEvenCpc).toBeGreaterThan(0);
    expect(base.breakEvenConversionRatePct).toBeGreaterThan(0);
    expect(base.cashRequiredForInitialOrder).toBeGreaterThan(0);
    // 500 units * landed cost
    expect(base.cashRequiredForInitialOrder).toBe(500 * (base.cogsTotal + base.logisticsTotal));
  });

  it('4. Handles negative-profit scenarios gracefully when costs exceed retail price', () => {
    const unprofitableAssumptions: UnitEconomicsAssumptions = {
      ...sampleAssumptions,
      retailPrice: 8.99,
      cogsFOB: 7.50,
      weightLbs: 3.5
    };

    const result = evaluateScenario(unprofitableAssumptions, 'conservative');
    expect(result.contributionProfitPerUnit).toBeLessThan(0);
    expect(result.marginPct).toBeLessThan(0);
    expect(result.roiPct).toBeLessThan(0);
  });

  it('5. Generates sensitivity analysis showing profit drivers ranked by impact', () => {
    const analysis = generateUnitEconomicsAnalysis(sampleAssumptions);

    expect(analysis.sensitivityDrivers.length).toBe(5);
    expect(analysis.sensitivityDrivers[0].sensitivityRank).toBe(1);
    expect(analysis.sensitivityDrivers[0].impactOnMonthlyProfitByPlus10Pct).toBeDefined();
    // Price change should have positive or negative impact, sorted by magnitude
    expect(Math.abs(analysis.sensitivityDrivers[0].impactOnMonthlyProfitByPlus10Pct))
      .toBeGreaterThanOrEqual(Math.abs(analysis.sensitivityDrivers[4].impactOnMonthlyProfitByPlus10Pct));
  });

  it('6. Calculates volumetric weight and UK/DE/CA marketplace fulfillment & peak storage fees', () => {
    const ukAssumptions: UnitEconomicsAssumptions = {
      ...sampleAssumptions,
      marketplace: 'UK',
      currency: 'GBP',
      dimensions: { length: 15, width: 10, height: 6 }, // Dim weight = 15*10*6 / 139 = 6.47 lbs
      weightLbs: 2.0,
      isPeakStorageSeason: true
    };

    const res = evaluateScenario(ukAssumptions, 'base');
    expect(res.dimWeightLbs).toBe(6.47);
    expect(res.billableWeightLbs).toBe(6.47);
    expect(res.sizeTierName).toContain('UK');
    expect(res.storageFeeAmount).toBeGreaterThan(0);
  });
});
