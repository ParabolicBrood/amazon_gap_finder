import { describe, it, expect } from "vitest";
import {
  evaluateScenario,
  generateUnitEconomicsAnalysis,
  calculateCategoryReferralFee,
  calculateFbaPickPackFee,
  validateLandedCogsGuardrail,
  UnitEconomicsAssumptions
} from "../../src/services/unitEconomicsEngine";

describe("Unit Economics Scale Normalization & Reasonable Boundaries ($15-$85)", () => {
  const baseAssumptions: UnitEconomicsAssumptions = {
    productTitle: "Stainless Steel Espresso Tamper 54mm",
    category: "Home & Kitchen",
    marketplace: "US",
    currency: "USD",
    retailPrice: 29.99,
    discountOrCouponPct: 0,
    cogsFOB: 5.20,
    inspectionRatePerUnit: 0.25,
    defectScrapAllowancePct: 2.0,
    packagingCost: 0.50,
    prepFee: 0.20,
    weightLbs: 1.1,
    dimensions: { length: 4, width: 4, height: 4 },
    inboundShippingRatePerLb: 1.80,
    dutyTariffPct: 5.0,
    inboundPlacementFee: 0.30,
    monthlyStorageFeePerUnit: 0.15,
    removalDisposalBufferPerUnit: 0.05,
    returnRatePct: 3.0,
    returnProcessingCost: 1.00,
    targetPpcCpc: 0.85,
    targetConversionRatePct: 12.0,
    targetTacosPct: 10.0,
    inventoryFinancingInterestPct: 8.0,
    initialOrderQty: 500,
    monthlySalesVolume: 450,
    sourceLabel: "Verified Supplier Quotation",
    freshnessTimestamp: Date.now(),
    confidence: "High"
  };

  it("1. Asserts reasonable financial boundaries for $30 retail product", () => {
    const res = evaluateScenario(baseAssumptions, "base");

    // Effective retail price strictly $29.99 (not $2999)
    expect(res.effectivePrice).toBe(29.99);

    // Landed cost strictly in single-digit USD range ($5 - $12)
    expect(res.cogsTotal + res.logisticsTotal).toBeGreaterThanOrEqual(5.00);
    expect(res.cogsTotal + res.logisticsTotal).toBeLessThanOrEqual(12.00);

    // Amazon fees strictly in reasonable range ($4 - $10)
    expect(res.amazonFeesTotal).toBeGreaterThanOrEqual(4.00);
    expect(res.amazonFeesTotal).toBeLessThanOrEqual(10.00);

    // Break-even CPC strictly between $1.00 and $5.00 for $30 product (never $300+)
    expect(res.breakEvenCpc).toBeGreaterThanOrEqual(1.00);
    expect(res.breakEvenCpc).toBeLessThanOrEqual(5.00);
  });

  it("2. Asserts reasonable financial boundaries across standard retail range ($15 to $85)", () => {
    const prices = [15.00, 25.50, 45.00, 65.00, 85.00];

    prices.forEach((price) => {
      const assumptions: UnitEconomicsAssumptions = {
        ...baseAssumptions,
        retailPrice: price,
        cogsFOB: price * 0.20, // 20% of retail price
      };

      const res = evaluateScenario(assumptions, "base");

      // Retail price strictly floating-point USD
      expect(res.effectivePrice).toBe(price);

      // Formulas do not yield multi-thousand-dollar outputs
      expect(res.contributionProfitPerUnit).toBeLessThan(price);
      expect(res.totalCostPerUnit).toBeLessThan(price * 1.5);

      // Break-even CPC strictly bounded (never $300+)
      expect(res.breakEvenCpc).toBeGreaterThanOrEqual(0.10);
      expect(res.breakEvenCpc).toBeLessThanOrEqual(10.00);
    });
  });

  it("3. Normalizes un-divided cent inputs (2550 and 2500 cents) to floating-point USD without anomalies", () => {
    const centAssumptions: UnitEconomicsAssumptions = {
      ...baseAssumptions,
      retailPrice: 2550, // 2550 cents instead of 25.50
      cogsFOB: 450, // 450 cents instead of 4.50
      targetPpcCpc: 85, // 85 cents instead of 0.85
    };

    const res = evaluateScenario(centAssumptions, "base");

    expect(res.effectivePrice).toBe(25.50);
    expect(res.cogsTotal).toBeLessThan(10.00);
    expect(res.contributionProfitPerUnit).toBeLessThan(25.50);
    expect(res.breakEvenCpc).toBeGreaterThanOrEqual(1.00);
    expect(res.breakEvenCpc).toBeLessThanOrEqual(5.00);

    // Also test clean hundred cent amounts (2500 cents = $25.00, 500 cents COGS = $5.00)
    const hundredCentsScenario = evaluateScenario({
      ...baseAssumptions,
      retailPrice: 2500,
      cogsFOB: 500,
      targetPpcCpc: 80,
    }, "base");

    expect(hundredCentsScenario.effectivePrice).toBe(25.00);
    expect(hundredCentsScenario.cogsTotal).toBeLessThan(10.00);
  });

  it("4. Preserves legitimate USD prices over $200 (e.g. $250.50 USD and $5000.00 USD) without corrupting them", () => {
    const highValUsdScenario = evaluateScenario({
      ...baseAssumptions,
      retailPrice: 250.50,
      cogsFOB: 35.00,
    }, "base");

    expect(highValUsdScenario.effectivePrice).toBe(250.50);
    expect(highValUsdScenario.cogsTotal).toBeGreaterThan(30.00);

    const extremeUsdScenario = evaluateScenario({
      ...baseAssumptions,
      retailPrice: 5000.00,
      cogsFOB: 500.00,
    }, "base");

    expect(extremeUsdScenario.effectivePrice).toBe(5000.00);
  });
});
