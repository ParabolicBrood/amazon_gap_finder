import { describe, it, expect, beforeEach } from 'vitest';
import {
  CATEGORY_BSR_DECAY_PARAMS,
  calculateDailySalesFromBSR,
  calculateWeeklyReviewVelocity,
  calculateFBAFeeBreakdown,
  resetXRayAnalysisCache,
  generateCompetitorXRayAnalysis
} from '../../src/services/xrayIntelligence';

describe('xrayIntelligence Service', () => {
  beforeEach(() => {
    resetXRayAnalysisCache();
  });

  describe('CATEGORY_BSR_DECAY_PARAMS', () => {
    it('contains configuration parameters for major Amazon categories', () => {
      expect(CATEGORY_BSR_DECAY_PARAMS['Home & Kitchen']).toBeDefined();
      expect(CATEGORY_BSR_DECAY_PARAMS['Beauty & Personal Care']).toBeDefined();
      expect(CATEGORY_BSR_DECAY_PARAMS['Automotive']).toBeDefined();
      expect(CATEGORY_BSR_DECAY_PARAMS['Pet Supplies']).toBeDefined();

      const home = CATEGORY_BSR_DECAY_PARAMS['Home & Kitchen'];
      expect(home.a).toBeGreaterThan(0);
      expect(home.b).toBeGreaterThan(0);
      expect(home.avgReviewRate).toBeGreaterThan(0);
      expect(home.standardReferralFeePercent).toBe(0.15);
      expect(home.avgReturnRatePercent).toBeGreaterThan(0);
    });
  });

  describe('calculateDailySalesFromBSR', () => {
    it('calculates estimated daily sales for valid BSR rank and category', () => {
      const sales = calculateDailySalesFromBSR(100, 'Home & Kitchen');
      expect(sales).toBeGreaterThan(0);
      expect(Number.isInteger(sales)).toBe(true);
    });

    it('handles non-positive BSR values by clamping BSR to at least 1', () => {
      const salesZero = calculateDailySalesFromBSR(0, 'Home & Kitchen');
      const salesNegative = calculateDailySalesFromBSR(-50, 'Home & Kitchen');
      const salesOne = calculateDailySalesFromBSR(1, 'Home & Kitchen');

      expect(salesZero).toEqual(salesOne);
      expect(salesNegative).toEqual(salesOne);
      expect(salesZero).toBeGreaterThanOrEqual(1);
    });

    it('falls back to Home & Kitchen decay parameters when category is unknown', () => {
      const unknownCatSales = calculateDailySalesFromBSR(500, 'NonExistentCategory');
      const homeKitchenSales = calculateDailySalesFromBSR(500, 'Home & Kitchen');

      expect(unknownCatSales).toEqual(homeKitchenSales);
    });

    it('ensures daily sales is at least 1 unit even for extremely high BSR', () => {
      const salesHighBSR = calculateDailySalesFromBSR(5000000, 'Office Products');
      expect(salesHighBSR).toBeGreaterThanOrEqual(1);
    });
  });

  describe('calculateWeeklyReviewVelocity', () => {
    it('calculates weekly review velocity given daily sales and category', () => {
      const velocity = calculateWeeklyReviewVelocity(50, 'Beauty & Personal Care');
      // 50 * 7 * 0.024 = 8.4
      expect(velocity).toBe(8.4);
    });

    it('returns a minimum review velocity floor of 0.2 for low or zero daily sales', () => {
      const velocityZero = calculateWeeklyReviewVelocity(0, 'Home & Kitchen');
      expect(velocityZero).toBe(0.2);
    });

    it('falls back to Home & Kitchen parameters for unknown categories', () => {
      const velocityUnknown = calculateWeeklyReviewVelocity(100, 'UnknownCat');
      const velocityHome = calculateWeeklyReviewVelocity(100, 'Home & Kitchen');
      expect(velocityUnknown).toEqual(velocityHome);
    });
  });

  describe('calculateFBAFeeBreakdown', () => {
    it('calculates standard referral fee (15%) and minimum referral fee floor ($0.30)', () => {
      const standardDims = { length: 10, width: 8, height: 4 };

      // Standard referral fee: 15% of $20 = $3.00
      const standardFee = calculateFBAFeeBreakdown(20, 'Home & Kitchen', standardDims, 1);
      expect(standardFee.referralFee).toBe(3.00);

      // Low price referral fee: 15% of $1.00 = $0.15 -> clamped to minimum $0.30
      const lowPriceFee = calculateFBAFeeBreakdown(1.00, 'Home & Kitchen', standardDims, 1);
      expect(lowPriceFee.referralFee).toBe(0.30);
    });

    it('applies category-specific referral fee rules (Beauty <= $10 is 8%, Automotive is 12%)', () => {
      const dims = { length: 10, width: 8, height: 4 };

      // Beauty <= $10 -> 8% ($10 * 0.08 = $0.80)
      const beautyLow = calculateFBAFeeBreakdown(10, 'Beauty & Personal Care', dims, 1);
      expect(beautyLow.referralFee).toBe(0.80);

      // Beauty > $10 -> 15% ($20 * 0.15 = $3.00)
      const beautyHigh = calculateFBAFeeBreakdown(20, 'Beauty & Personal Care', dims, 1);
      expect(beautyHigh.referralFee).toBe(3.00);

      // Automotive -> 12% ($50 * 0.12 = $6.00)
      const automotiveFee = calculateFBAFeeBreakdown(50, 'Automotive', dims, 1);
      expect(automotiveFee.referralFee).toBe(6.00);
    });

    it('classifies Small Standard size tier and applies correct pick and pack fee', () => {
      const smallDims = { length: 14, width: 10, height: 0.5 };

      // Weight <= 0.5lb -> $3.22
      const feeLight = calculateFBAFeeBreakdown(15, 'Home & Kitchen', smallDims, 0.4);
      expect(feeLight.sizeTier).toBe('Small Standard');
      expect(feeLight.pickAndPackFee).toBe(3.22);

      // Weight 0.5lb - 1.0lb -> $3.45
      const feeHeavy = calculateFBAFeeBreakdown(15, 'Home & Kitchen', smallDims, 0.8);
      expect(feeHeavy.sizeTier).toBe('Small Standard');
      expect(feeHeavy.pickAndPackFee).toBe(3.45);
    });

    it('classifies Large Standard size tiers and pick and pack fees', () => {
      // Dimensions with small cubic volume so billable weight is determined by scale weightLbs
      const compactLargeDims = { length: 8, width: 6, height: 2 };

      // Billable weight <= 0.75lb -> Large Standard (12oz) $3.86
      const fee12oz = calculateFBAFeeBreakdown(25, 'Home & Kitchen', compactLargeDims, 0.5);
      expect(fee12oz.sizeTier).toBe('Large Standard (12oz)');
      expect(fee12oz.pickAndPackFee).toBe(3.86);

      // Billable weight <= 1.5lb -> Large Standard (1.5lb) $4.75
      const fee1_5lb = calculateFBAFeeBreakdown(25, 'Home & Kitchen', compactLargeDims, 1.2);
      expect(fee1_5lb.sizeTier).toBe('Large Standard (1.5lb)');
      expect(fee1_5lb.pickAndPackFee).toBe(4.75);

      // Billable weight > 1.5lb (up to 2.0lb) -> Large Standard (2lb) $5.40
      const fee2lb = calculateFBAFeeBreakdown(25, 'Home & Kitchen', compactLargeDims, 1.8);
      expect(fee2lb.sizeTier).toBe('Large Standard (2lb)');
      expect(fee2lb.pickAndPackFee).toBe(5.40);
    });

    it('classifies Small Oversize tier for items exceeding Large Standard limits', () => {
      const oversizeDims = { length: 24, width: 16, height: 10 }; // Length > 18
      const feeOversize = calculateFBAFeeBreakdown(50, 'Home & Kitchen', oversizeDims, 5);

      expect(feeOversize.sizeTier).toBe('Small Oversize');
      // Dimensional weight = (24 * 16 * 10) / 139 = 27.625lb
      // pickAndPackFee = 9.73 + (27.625 - 2) * 0.42 = 20.4925 -> rounded to 20.49
      expect(feeOversize.pickAndPackFee).toBe(20.49);
    });

    it('calculates monthly storage fees and inbound shipping estimate correctly', () => {
      const dims = { length: 12, width: 12, height: 12 }; // 1 cubic foot
      const fee = calculateFBAFeeBreakdown(30, 'Home & Kitchen', dims, 2.0);

      expect(fee.monthlyStorageFeeNormal).toBe(0.87); // 1 cu ft * 0.87
      expect(fee.monthlyStorageFeeQ4).toBe(2.40);    // 1 cu ft * 2.40
      expect(fee.inboundShippingEst).toBe(0.90);     // 2 lbs * $0.45/lb
    });
  });

  describe('generateCompetitorXRayAnalysis', () => {
    it('generates complete competitor X-Ray analysis with 10 competitor items', () => {
      const result = generateCompetitorXRayAnalysis('garlic press', 'Kitchen & Dining', 24.99);

      expect(result.searchQuery).toBe('garlic press');
      expect(result.category).toBe('Kitchen & Dining');
      expect(result.items).toHaveLength(10);
      expect(result.totalEstMonthlyRevenue).toBeGreaterThan(0);
      expect(result.avgSellingPrice).toBeGreaterThan(0);
      expect(result.serpSlotDensity.organicCount + result.serpSlotDensity.sponsoredCount).toBe(10);
      expect(result.assetGapSummary).toBeDefined();
      expect(result.ppcSummary).toBeDefined();
      expect(result.bsrFormulaDescription).toContain('Daily Sales =');
    });

    it('produces deterministic output for the same keyword input', () => {
      const res1 = generateCompetitorXRayAnalysis('espresso maker', 'Home & Kitchen', 49.99);
      resetXRayAnalysisCache();
      const res2 = generateCompetitorXRayAnalysis('espresso maker', 'Home & Kitchen', 49.99);

      expect(res1.totalEstMonthlyRevenue).toBe(res2.totalEstMonthlyRevenue);
      expect(res1.avgSellingPrice).toBe(res2.avgSellingPrice);
      expect(res1.items[0].asin).toBe(res2.items[0].asin);
    });

    it('uses bounded Map cache to return identical cached object on repeat invocations', () => {
      const res1 = generateCompetitorXRayAnalysis('yoga mat', 'Sports & Outdoors', 29.99);
      const res2 = generateCompetitorXRayAnalysis('yoga mat', 'Sports & Outdoors', 29.99);

      expect(res1).toBe(res2); // Same object reference from cache
    });

    it('falls back to Home & Kitchen if category is invalid', () => {
      const result = generateCompetitorXRayAnalysis('dog toy', 'InvalidCategoryName', 19.99);
      expect(result.category).toBe('Home & Kitchen');
    });

    it('evicts oldest cache entry when cache size reaches maximum capacity (2000)', () => {
      // Fill cache with 2000 entries
      for (let i = 0; i < 2000; i++) {
        generateCompetitorXRayAnalysis(`keyword_${i}`, 'Home & Kitchen', 10 + (i % 10));
      }

      // First key should be in cache
      const resOldFirstCall = generateCompetitorXRayAnalysis('keyword_0', 'Home & Kitchen', 10);

      // Adding one more key trigger eviction of oldest entry ('keyword_0')
      generateCompetitorXRayAnalysis('overflow_keyword', 'Home & Kitchen', 15);

      // Subsequent query for 'keyword_0' should generate a fresh result object (different reference)
      const resOldSecondCall = generateCompetitorXRayAnalysis('keyword_0', 'Home & Kitchen', 10);
      expect(resOldFirstCall).not.toBe(resOldSecondCall);
    });
  });
});
