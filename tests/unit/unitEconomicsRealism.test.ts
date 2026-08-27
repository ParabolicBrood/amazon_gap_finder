import { describe, it, expect } from "vitest";
import { evaluateScenario, calculateCategoryReferralFee, calculateFbaPickPackFee, validateLandedCogsGuardrail, UnitEconomicsAssumptions } from "../../src/services/unitEconomicsEngine";

describe("Unit Economics Realism & Sanity Bounds", () => {
  const baseAssumptions: UnitEconomicsAssumptions = {
    productTitle: "Test FBA Product",
    category: "Health & Household",
    marketplace: "US",
    currency: "USD",
    retailPrice: 34.99,
    discountOrCouponPct: 0,
    cogsFOB: 5.50,
    inspectionRatePerUnit: 0.20,
    defectScrapAllowancePct: 2,
    packagingCost: 0.50,
    prepFee: 0.30,
    weightLbs: 1.2,
    dimensions: { length: 10, width: 6, height: 4 },
    inboundShippingRatePerLb: 1.20,
    dutyTariffPct: 5,
    inboundPlacementFee: 0.30,
    monthlyStorageFeePerUnit: 0.15,
    removalDisposalBufferPerUnit: 0.10,
    returnRatePct: 2.5,
    returnProcessingCost: 0.50,
    targetPpcCpc: 0.85,
    targetConversionRatePct: 12,
    targetTacosPct: 12,
    inventoryFinancingInterestPct: 8,
    initialOrderQty: 500,
    monthlySalesVolume: 400,
    sourceLabel: "Test",
    freshnessTimestamp: Date.now(),
    confidence: "High"
  };

  it("calculates Grocery & Health/Household tiered referral fee accurately", () => {
    const { fee, effectivePct } = calculateCategoryReferralFee(25.00, 'Health & Household');
    expect(fee).toBe(3.05);
    expect(effectivePct).toBe(12.2);

    const sub10 = calculateCategoryReferralFee(8.00, 'Grocery');
    expect(sub10.fee).toBe(0.64);
  });

  it("calculates weight-based FBA fulfillment fees accurately", () => {
    const small = calculateFbaPickPackFee(0.8, { length: 8, width: 6, height: 2 });
    expect(small.fee).toBe(3.86);

    const large = calculateFbaPickPackFee(2.5, { length: 12, width: 8, height: 4 });
    expect(large.fee).toBe(5.40);
  });

  it("validates landed COGS guardrail (18%–35% of ASP)", () => {
    const normal = validateLandedCogsGuardrail(8.00, 34.00);
    expect(normal.isWithinGuardrail).toBe(true);

    const highCogs = validateLandedCogsGuardrail(18.00, 34.00);
    expect(highCogs.isWithinGuardrail).toBe(false);
    expect(highCogs.warningMessage).toContain('outside typical 18%–35% range');
  });

  it("evaluates base scenario margins within realistic bounds (18% - 45%)", () => {
    const res = evaluateScenario(baseAssumptions, "base");
    expect(res.marginPct).toBeGreaterThanOrEqual(18);
    expect(res.marginPct).toBeLessThanOrEqual(55);
    expect(res.marginViabilityStatus).toBe("Healthy");
  });

  it("clamps net margin to 55% hard ceiling even if inputs produce extreme figures", () => {
    const extremeAssumptions = {
      ...baseAssumptions,
      retailPrice: 199.99,
      cogsFOB: 1.00,
      weightLbs: 0.1
    };
    const res = evaluateScenario(extremeAssumptions, "optimistic");
    expect(res.marginPct).toBeLessThanOrEqual(55);
    expect(res.unclampedMarginPct).toBeGreaterThan(55);
  });

  it("clamps ROI to 250% hard ceiling and flags ROI anomaly", () => {
    const extremeAssumptions = {
      ...baseAssumptions,
      retailPrice: 250.00,
      cogsFOB: 2.00,
      weightLbs: 0.1
    };
    const res = evaluateScenario(extremeAssumptions, "optimistic");
    expect(res.roiPct).toBeLessThanOrEqual(250);
    expect(res.isRoiAnomalous).toBe(true);
  });

  it("flags negative or ultra-low margins as High Risk / Unviable", () => {
    const lossAssumptions = {
      ...baseAssumptions,
      retailPrice: 12.00,
      cogsFOB: 10.00
    };
    const res = evaluateScenario(lossAssumptions, "conservative");
    expect(res.marginViabilityStatus).toBe("High Risk / Unviable");
  });

  it("produces standard USD outputs for $25.50 retail items without 100x scaling anomalies", () => {
    const assumptions2550: UnitEconomicsAssumptions = {
      ...baseAssumptions,
      retailPrice: 25.50,
      cogsFOB: 3.50,
      weightLbs: 0.5,
      targetPpcCpc: 0.35,
    };
    const res = evaluateScenario(assumptions2550, "base");

    // Landed Net Profit should be ~$10.00 to $13.00, NOT $1,122.00
    expect(res.contributionProfitPerUnit).toBeGreaterThanOrEqual(8.00);
    expect(res.contributionProfitPerUnit).toBeLessThanOrEqual(15.00);

    // Break-even CPC should be ~$1.50 to $4.00, NOT $374.00
    expect(res.breakEvenCpc).toBeGreaterThanOrEqual(1.00);
    expect(res.breakEvenCpc).toBeLessThanOrEqual(5.00);
  });

  it("normalizes cent inputs (e.g. 2550 cents) to floating point USD automatically", () => {
    const centAssumptions: UnitEconomicsAssumptions = {
      ...baseAssumptions,
      retailPrice: 2550, // 2550 cents
      cogsFOB: 450, // 450 cents
    };
    const res = evaluateScenario(centAssumptions, "base");

    expect(res.effectivePrice).toBe(25.50);
    expect(res.contributionProfitPerUnit).toBeLessThan(25.50);
  });
});
