import { describe, it, expect } from "vitest";
import { calculateCategoryReferralFee, evaluateScenario } from "../../src/services/unitEconomicsEngine";
import { sanitizeFinancialBounds } from "../../src/services/dataSanitizer";

describe("Financial & Unit Economics Precision", () => {
  describe("Grocery Category Fee Cliff", () => {
    it("should apply 8% referral fee for Grocery items <= $10.00 and standard 15% with $0.30 floor above $10.00", () => {
      const fee999 = calculateCategoryReferralFee(9.99, "Grocery & Gourmet Food");
      expect(fee999.fee).toBe(0.80);
      expect(fee999.effectivePct).toBe(8);

      const fee1000 = calculateCategoryReferralFee(10.00, "Grocery & Gourmet Food");
      expect(fee1000.fee).toBe(0.80);
      expect(fee1000.effectivePct).toBe(8);

      const fee1001 = calculateCategoryReferralFee(10.01, "Grocery & Gourmet Food");
      // 8% of 10.00 = 0.80 + 15% of 0.01 = 0.0015 => total ~ 0.80
      expect(fee1001.fee).toBe(0.80);

      const fee20 = calculateCategoryReferralFee(20.00, "Grocery & Gourmet Food");
      // 8% of $15.00 ($1.20) + 15% of $5.00 ($0.75) = $1.95
      expect(fee20.fee).toBe(1.95);
      expect(fee20.effectivePct).toBe(9.75);

      const cheapItem = calculateCategoryReferralFee(1.50, "Grocery & Gourmet Food");
      expect(cheapItem.fee).toBe(0.30); // minimum $0.30 floor
    });
  });

  describe("Negative Margin & Extreme Value Scenarios", () => {
    it("should safely handle ASP = $0.00, $5,000.00, and Landed COGS exceeding ASP without crashing or NaN", () => {
      const zeroScenario = evaluateScenario({
        productTitle: "Free Promo Item",
        category: "Health & Household",
        marketplace: "US",
        currency: "$",
        retailPrice: 0.00,
        discountOrCouponPct: 0,
        cogsFOB: 2.00,
        inspectionRatePerUnit: 0,
        defectScrapAllowancePct: 0,
        packagingCost: 0,
        prepFee: 0,
        weightLbs: 0.5,
        dimensions: { length: 6, width: 4, height: 1 },
        inboundShippingRatePerLb: 1.0,
        dutyTariffPct: 0,
        inboundPlacementFee: 0.30,
        monthlyStorageFeePerUnit: 0.10,
        removalDisposalBufferPerUnit: 0.05,
        returnProcessingCost: 0.50,
        targetPpcCpc: 1.00,
        targetConversionRatePct: 10,
        targetTacosPct: 10,
        inventoryFinancingInterestPct: 8,
        initialOrderQty: 500,
        monthlySalesVolume: 500
      }, "base");

      expect(Number.isNaN(zeroScenario.marginPct)).toBe(false);
      expect(Number.isFinite(zeroScenario.marginPct)).toBe(true);
      expect(zeroScenario.marginViabilityStatus).toBe("High Risk / Unviable");

      const highPriceScenario = evaluateScenario({
        productTitle: "Luxury Commercial Machinery",
        category: "Home & Kitchen",
        marketplace: "US",
        currency: "$",
        retailPrice: 5000.00,
        discountOrCouponPct: 0,
        cogsFOB: 1200.00,
        inspectionRatePerUnit: 10.0,
        defectScrapAllowancePct: 1,
        packagingCost: 15.0,
        prepFee: 5.0,
        weightLbs: 25.0,
        dimensions: { length: 30, width: 20, height: 15 },
        inboundShippingRatePerLb: 2.50,
        dutyTariffPct: 5.0,
        inboundPlacementFee: 1.50,
        monthlyStorageFeePerUnit: 2.00,
        removalDisposalBufferPerUnit: 1.00,
        returnProcessingCost: 10.00,
        targetPpcCpc: 5.00,
        targetConversionRatePct: 15,
        targetTacosPct: 10,
        inventoryFinancingInterestPct: 8,
        initialOrderQty: 50,
        monthlySalesVolume: 50
      }, "base");

      expect(Number.isNaN(highPriceScenario.marginPct)).toBe(false);
      expect(highPriceScenario.effectivePrice).toBe(5000.00);

      const bounds = sanitizeFinancialBounds(120.0, 350.0, 5000.00, 1200.00);
      expect(bounds.clampedNetMarginPct).toBe(55);
      expect(bounds.clampedRoiPct).toBe(250);
    });
  });
});
