import { describe, it, expect } from "vitest";
import {
  calculateCategoryReferralFee,
  evaluateScenario,
  calculateSeasonalMonthlyStorageFee,
  calculateAgedInventorySurchargeForecast
} from "../../src/services/unitEconomicsEngine";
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
      // 8% of 10.00 ($0.80) + 15% of 10.00 ($1.50) = $2.30
      expect(fee20.fee).toBe(2.30);
      expect(fee20.effectivePct).toBe(11.5);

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

  describe("Q4 Holiday Peak Storage Surcharges & Aging Inventory Risk", () => {
    it("should calculate seasonal monthly storage fees per cubic foot for Standard and Oversize tiers", () => {
      // Standard-size item: 10 in x 6 in x 4 in = 240 cu in = 240/1728 = ~0.13888 cu ft
      const standardDim = { length: 10, width: 6, height: 4 };
      const standardStorage = calculateSeasonalMonthlyStorageFee(standardDim, 1.2, "standard");
      expect(standardStorage.isOversize).toBe(false);
      // Jan-Sep (Standard): 0.13888 * 0.87 = $0.12
      expect(standardStorage.monthlyStorageFeeNormal).toBe(0.12);
      // Q4 Peak (Standard): 0.13888 * 2.40 = $0.33
      expect(standardStorage.monthlyStorageFeeQ4).toBe(0.33);
      // Blended: (9 * 0.12 + 3 * 0.33) / 12 = (1.08 + 0.99) / 12 = 0.17
      expect(standardStorage.monthlyStorageFeeBlended).toBe(0.17);

      // Oversize item: 20 in x 10 in x 8 in = 1600 cu in = 1600/1728 = ~0.9259 cu ft
      const oversizeDim = { length: 20, width: 10, height: 8 };
      const oversizeStorage = calculateSeasonalMonthlyStorageFee(oversizeDim, 15, "q4");
      expect(oversizeStorage.isOversize).toBe(true);
      // Jan-Sep (Oversize): 0.9259 * 0.56 = $0.52
      expect(oversizeStorage.monthlyStorageFeeNormal).toBe(0.52);
      // Q4 Peak (Oversize): 0.9259 * 1.40 = $1.30
      expect(oversizeStorage.monthlyStorageFeeQ4).toBe(1.30);
      expect(oversizeStorage.effectiveFeePerUnit).toBe(1.30);
    });

    it("should forecast Aged Inventory Surcharges for 181-270, 271-365, and 365+ days with minimum floor enforcement", () => {
      // Small item: 4 in x 4 in x 2 in = 32 cu in = 32/1728 = 0.0185 cu ft
      const smallDim = { length: 4, width: 4, height: 2 };
      const agedForecastSmall = calculateAgedInventorySurchargeForecast(smallDim, 0.5);
      // 181-270: 0.0185 * 1.50 = $0.03
      expect(agedForecastSmall.day181To270SurchargePerUnit).toBe(0.03);
      // 271-365: 0.0185 * 3.80 = $0.07
      expect(agedForecastSmall.day271To365SurchargePerUnit).toBe(0.07);
      // 365+: 0.0185 * 6.90 = $0.128 => lower than $0.15 floor => enforced $0.15 minimum floor
      expect(agedForecastSmall.day365PlusSurchargePerUnit).toBe(0.15);

      // Medium item: 12 in x 12 in x 6 in = 864 cu in = 0.5 cu ft
      const medDim = { length: 12, width: 12, height: 6 };
      const agedForecastMed = calculateAgedInventorySurchargeForecast(medDim, 2.5);
      // 181-270: 0.5 * 1.50 = $0.75
      expect(agedForecastMed.day181To270SurchargePerUnit).toBe(0.75);
      // 271-365: 0.5 * 3.80 = $1.90
      expect(agedForecastMed.day271To365SurchargePerUnit).toBe(1.90);
      // 365+: 0.5 * 6.90 = $3.45 (> $0.15 floor)
      expect(agedForecastMed.day365PlusSurchargePerUnit).toBe(3.45);
    });
  });
});
