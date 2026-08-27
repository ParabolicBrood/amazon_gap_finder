import { describe, it, expect } from 'vitest';
import {
  calculateFbaPickPackFee,
  evaluateScenario,
  generateUnitEconomicsAnalysis,
  UnitEconomicsAssumptions,
  FEE_SCHEDULE_VERSION
} from '../../src/services/unitEconomicsEngine';
import { validateUnitEconomicsMath } from '../../src/services/dataTruthValidator';

describe('Unit Economics Engine & Gatekeeper Tests', () => {
  const baseAssumptions: UnitEconomicsAssumptions = {
    productTitle: 'Stainless Steel Garlic Press Pro',
    category: 'Home & Kitchen',
    marketplace: 'US',
    currency: 'USD',
    retailPrice: 29.99,
    discountOrCouponPct: 0,
    cogsFOB: 4.50,
    inspectionRatePerUnit: 0.25,
    defectScrapAllowancePct: 2,
    packagingCost: 0.65,
    prepFee: 0.30,
    weightLbs: 0.85,
    dimensions: { length: 7, width: 2, height: 1.5 },
    inboundShippingRatePerLb: 1.20,
    dutyTariffPct: 5,
    inboundPlacementFee: 0.25,
    referralFeePct: 15,
    monthlyStorageFeePerUnit: 0.15,
    removalDisposalBufferPerUnit: 0.10,
    returnRatePct: 3,
    returnProcessingCost: 1.00,
    targetPpcCpc: 0.85,
    targetConversionRatePct: 12,
    targetTacosPct: 10,
    inventoryFinancingInterestPct: 8,
    initialOrderQty: 500,
    monthlySalesVolume: 400,
    sourceLabel: 'Verified Primary Input',
    freshnessTimestamp: Date.now(),
    confidence: 'High'
  };

  it('calculates FBA fee tiers correctly (standard vs oversize)', () => {
    const smallStd = calculateFbaPickPackFee(0.4, { length: 6, width: 2, height: 1 });
    expect(smallStd.tierName).toContain('Small standard-size');
    expect(smallStd.fee).toBe(3.22);

    const oversize = calculateFbaPickPackFee(22, { length: 20, width: 10, height: 5 });
    expect(oversize.tierName).toContain('Oversize');
    expect(oversize.fee).toBeGreaterThan(9.50);
  });

  it('evaluates conservative, base, and optimistic scenarios with fee schedule version', () => {
    const analysis = generateUnitEconomicsAnalysis(baseAssumptions);

    expect(analysis.feeScheduleVersion).toBe(FEE_SCHEDULE_VERSION);
    expect(analysis.scenarios.base.contributionProfitPerUnit).toBeGreaterThan(0);
    expect(analysis.scenarios.optimistic.contributionProfitPerUnit).toBeGreaterThan(
      analysis.scenarios.conservative.contributionProfitPerUnit
    );
  });

  it('enforces mathematical identity for Contribution Profit = Selling Price - Costs', () => {
    const scenario = evaluateScenario(baseAssumptions, 'base');
    const calculatedSum = scenario.cogsTotal + scenario.logisticsTotal + scenario.amazonFeesTotal + scenario.ppcCostTotal + scenario.returnsCostTotal + scenario.financingCostTotal;

    expect(scenario.totalCostPerUnit).toBeCloseTo(calculatedSum, 2);
    expect(scenario.contributionProfitPerUnit).toBeCloseTo(scenario.effectivePrice - scenario.totalCostPerUnit, 2);
  });

  it('blocks "Launch Ready" status when net margin is under 20%', () => {
    // Low margin test case: high COGS, low selling price
    const lowMarginValidation = validateUnitEconomicsMath({
      sellingPrice: 15.00,
      fbaFees: 4.50,
      referralFee: 2.25,
      cogs: 7.00,
      shipping: 1.00,
      adSpend: 1.50,
      isDemoData: false,
      ipRiskFlagged: false,
      complianceGatesComplete: true
    });

    expect(lowMarginValidation.calculatedContributionProfit).toBe(-1.25);
    expect(lowMarginValidation.launchReadyStatusAllowed).toBe(false);
    expect(lowMarginValidation.blockingReasons.some(r => r.includes('under the 20% launch threshold'))).toBe(true);
  });

  it('blocks "Launch Ready" status when IP risk is flagged or source is unverified demo data', () => {
    const highMarginWithRisk = validateUnitEconomicsMath({
      sellingPrice: 40.00,
      fbaFees: 5.00,
      referralFee: 6.00,
      cogs: 5.00,
      shipping: 2.00,
      adSpend: 3.00, // Profit = $19.00 (47.5% margin)
      isDemoData: true,
      ipRiskFlagged: true,
      complianceGatesComplete: false
    });

    expect(highMarginWithRisk.launchReadyStatusAllowed).toBe(false);
    expect(highMarginWithRisk.blockingReasons.length).toBe(3);
  });
});
