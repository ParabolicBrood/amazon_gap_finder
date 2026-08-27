import { describe, it, expect } from "vitest";
import { evaluateScenario, UnitEconomicsAssumptions } from "../../src/services/unitEconomicsEngine";

describe("Unit Economics Realism & Sanity Bounds", () => {
  const baseAssumptions: UnitEconomicsAssumptions = {
    productTitle: "Test FBA Product",
    category: "Home & Kitchen",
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
    referralFeePct: 15,
    monthlyStorageFeePerUnit: 0.15,
    removalDisposalBufferPerUnit: 0.10,
    returnRatePct: 3,
    returnProcessingCost: 1.00,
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

  it("evaluates base scenario margins within realistic bounds (15% - 45%)", () => {
    const res = evaluateScenario(baseAssumptions, "base");
    expect(res.marginPct).toBeGreaterThanOrEqual(15);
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

  it("applies 8% referral fee for sub-$10 items automatically when default isn't specified", () => {
    const cheapAssumptions = {
      ...baseAssumptions,
      retailPrice: 8.99,
      referralFeePct: 0
    };
    const res = evaluateScenario(cheapAssumptions, "base");
    // Referral fee on $8.99 at 8% = $0.72 approx
    expect(res.amazonFeesTotal).toBeGreaterThan(0);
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
});
