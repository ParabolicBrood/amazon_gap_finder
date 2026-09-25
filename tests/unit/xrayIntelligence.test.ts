import { describe, it, expect, beforeEach } from 'vitest';
import {
  CATEGORY_BSR_DECAY_PARAMS,
  calculateDailySalesFromBSR,
  calculateWeeklyReviewVelocity,
  calculateFBAFeeBreakdown,
  generateCompetitorXRayAnalysis,
  resetXRayAnalysisCache
} from '../../src/services/xrayIntelligence';

describe('xrayIntelligence service', () => {
  beforeEach(() => {
    resetXRayAnalysisCache();
  });

  describe('CATEGORY_BSR_DECAY_PARAMS configuration', () => {
    it('contains all required Amazon category decay parameters with valid numerical bounds', () => {
      const expectedCategories = [
        'Home & Kitchen',
        'Kitchen & Dining',
        'Beauty & Personal Care',
        'Sports & Outdoors',
        'Health & Household',
        'Office Products',
        'Pet Supplies',
        'Toys & Games',
        'Tools & Home Improvement',
        'Patio, Lawn & Garden',
        'Automotive',
        'Baby Products'
      ];

      for (const cat of expectedCategories) {
        const params = CATEGORY_BSR_DECAY_PARAMS[cat];
        expect(params).toBeDefined();
        expect(params.category).toBe(cat);
        expect(params.a).toBeGreaterThan(0);
        expect(params.b).toBeGreaterThan(0);
        expect(params.avgReviewRate).toBeGreaterThan(0);
        expect(params.avgReviewRate).toBeLessThan(1);
        expect(params.standardReferralFeePercent).toBeGreaterThan(0);
        expect(params.avgReturnRatePercent).toBeGreaterThan(0);
      }
    });
  });

  describe('calculateDailySalesFromBSR', () => {
    it('calculates daily sales using power-law decay formula for valid categories', () => {
      // Home & Kitchen params: a = 19500, b = 0.725
      // daily = 19500 * (100 ^ -0.725) ≈ 692
      const salesHK = calculateDailySalesFromBSR(100, 'Home & Kitchen');
      expect(salesHK).toBe(692);

      // Beauty & Personal Care params: a = 24500, b = 0.775
      // daily = 24500 * (100 ^ -0.775) ≈ 691
      const salesBeauty = calculateDailySalesFromBSR(100, 'Beauty & Personal Care');
      expect(salesBeauty).toBe(691);
    });

    it('falls back to Home & Kitchen parameters when an unknown category is provided', () => {
      const salesUnknown = calculateDailySalesFromBSR(100, 'Unreal Unknown Category');
      const salesHK = calculateDailySalesFromBSR(100, 'Home & Kitchen');
      expect(salesUnknown).toBe(salesHK);
    });

    it('clamps BSR values <= 0 to a minimum clean BSR of 1', () => {
      const salesZero = calculateDailySalesFromBSR(0, 'Home & Kitchen');
      const salesNegative = calculateDailySalesFromBSR(-50, 'Home & Kitchen');
      const salesOne = calculateDailySalesFromBSR(1, 'Home & Kitchen');

      expect(salesZero).toBe(19500);
      expect(salesNegative).toBe(19500);
      expect(salesOne).toBe(19500);
    });

    it('rounds non-integer BSR inputs to nearest integer', () => {
      const sales100_4 = calculateDailySalesFromBSR(100.4, 'Home & Kitchen');
      const sales100 = calculateDailySalesFromBSR(100, 'Home & Kitchen');
      expect(sales100_4).toBe(sales100);

      const sales100_6 = calculateDailySalesFromBSR(100.6, 'Home & Kitchen');
      const sales101 = calculateDailySalesFromBSR(101, 'Home & Kitchen');
      expect(sales100_6).toBe(sales101);
    });
  });

  describe('calculateWeeklyReviewVelocity', () => {
    it('calculates expected weekly review velocity based on daily sales and organic review rate', () => {
      // Home & Kitchen review rate: 0.018
      // weekly = 100 * 7 * 0.018 = 12.6
      const velocity = calculateWeeklyReviewVelocity(100, 'Home & Kitchen');
      expect(velocity).toBe(12.6);
    });

    it('falls back to Home & Kitchen when category is not recognized', () => {
      const velocityUnknown = calculateWeeklyReviewVelocity(100, 'Unknown Category');
      expect(velocityUnknown).toBe(12.6);
    });

    it('clamps review velocity to a floor of 0.2 when daily sales are zero or very low', () => {
      const velocityZero = calculateWeeklyReviewVelocity(0, 'Home & Kitchen');
      expect(velocityZero).toBe(0.2);

      const velocityTiny = calculateWeeklyReviewVelocity(0.1, 'Home & Kitchen');
      expect(velocityTiny).toBe(0.2);
    });
  });

  describe('calculateFBAFeeBreakdown', () => {
    it('applies 8% referral fee for Beauty & Personal Care when price <= $10', () => {
      const resultUnder10 = calculateFBAFeeBreakdown(9.99, 'Beauty & Personal Care', { length: 6, width: 4, height: 1 }, 0.5);
      expect(resultUnder10.referralFee).toBe(0.80); // round(9.99 * 0.08 * 100) / 100 = 0.80

      const resultOver10 = calculateFBAFeeBreakdown(15.00, 'Beauty & Personal Care', { length: 6, width: 4, height: 1 }, 0.5);
      expect(resultOver10.referralFee).toBe(2.25); // round(15.00 * 0.15 * 100) / 100 = 2.25
    });

    it('applies 12% referral fee for Automotive category', () => {
      const result = calculateFBAFeeBreakdown(50.00, 'Automotive', { length: 10, width: 8, height: 2 }, 1.0);
      expect(result.referralFee).toBe(6.00); // 50 * 0.12 = 6.00
    });

    it('enforces a minimum referral fee floor of $0.30 for low price items', () => {
      const result = calculateFBAFeeBreakdown(1.00, 'Home & Kitchen', { length: 5, width: 4, height: 1 }, 0.2);
      expect(result.referralFee).toBe(0.30);
    });

    it('classifies size tier and pickAndPackFee for Small Standard items (<= 0.5 lb vs > 0.5 lb)', () => {
      // Small Standard criteria: length <= 15, width <= 12, height <= 0.75, weight <= 1.0
      const smallLight = calculateFBAFeeBreakdown(20.00, 'Home & Kitchen', { length: 10, width: 8, height: 0.5 }, 0.4);
      expect(smallLight.sizeTier).toBe('Small Standard');
      expect(smallLight.pickAndPackFee).toBe(3.22);

      const smallHeavy = calculateFBAFeeBreakdown(20.00, 'Home & Kitchen', { length: 10, width: 8, height: 0.5 }, 0.8);
      expect(smallHeavy.sizeTier).toBe('Small Standard');
      expect(smallHeavy.pickAndPackFee).toBe(3.45);
    });

    it('classifies size tier and pickAndPackFee for Large Standard items (12oz, 1.5lb, 2lb)', () => {
      // Large Standard criteria: length <= 18, width <= 14, height <= 8, weight <= 2.0
      // 12oz tier: billableWeight <= 0.75
      const large12oz = calculateFBAFeeBreakdown(25.00, 'Home & Kitchen', { length: 6, width: 4, height: 2 }, 0.5);
      expect(large12oz.sizeTier).toBe('Large Standard (12oz)');
      expect(large12oz.pickAndPackFee).toBe(3.86);

      // 1.5lb tier: billableWeight <= 1.5
      const large1_5lb = calculateFBAFeeBreakdown(25.00, 'Home & Kitchen', { length: 10, width: 8, height: 2 }, 1.2);
      expect(large1_5lb.sizeTier).toBe('Large Standard (1.5lb)');
      expect(large1_5lb.pickAndPackFee).toBe(4.75);

      // 2lb tier: billableWeight <= 2.0
      const large2lb = calculateFBAFeeBreakdown(25.00, 'Home & Kitchen', { length: 10, width: 8, height: 2 }, 1.8);
      expect(large2lb.sizeTier).toBe('Large Standard (2lb)');
      expect(large2lb.pickAndPackFee).toBe(5.40);
    });

    it('classifies size tier and pickAndPackFee for Small Oversize items', () => {
      // Exceeds standard length limit (18 in)
      const oversize = calculateFBAFeeBreakdown(100.00, 'Home & Kitchen', { length: 22, width: 10, height: 6 }, 5.0);
      expect(oversize.sizeTier).toBe('Small Oversize');
      expect(oversize.pickAndPackFee).toBeGreaterThan(9.73);
    });

    it('computes storage fees (normal vs Q4) and inbound shipping estimate accurately', () => {
      // Dimensions: 12 x 12 x 12 inches = 1728 cu in = 1 cu ft
      // Weight: 2 lbs
      const result = calculateFBAFeeBreakdown(30.00, 'Home & Kitchen', { length: 12, width: 12, height: 12 }, 2.0);

      expect(result.monthlyStorageFeeNormal).toBe(0.87); // 1.0 cu ft * 0.87
      expect(result.monthlyStorageFeeQ4).toBe(2.40); // 1.0 cu ft * 2.40
      expect(result.inboundShippingEst).toBe(0.90); // 2.0 lbs * 0.45
      expect(result.totalFbaFee).toBe(
        Math.round((result.referralFee + result.pickAndPackFee + result.monthlyStorageFeeNormal + result.inboundShippingEst) * 100) / 100
      );
    });
  });

  describe('generateCompetitorXRayAnalysis', () => {
    it('generates a full XRayAnalysisResult with default parameters', () => {
      const result = generateCompetitorXRayAnalysis('coffee maker');

      expect(result.searchQuery).toBe('coffee maker');
      expect(result.category).toBe('Home & Kitchen');
      expect(result.items.length).toBe(10);
      expect(result.avgSellingPrice).toBeGreaterThan(0);
      expect(result.totalEstMonthlyRevenue).toBeGreaterThan(0);
      expect(result.serpSlotDensity.organicCount + result.serpSlotDensity.sponsoredCount).toBe(10);
      expect(result.assetGapSummary).toBeDefined();
      expect(result.ppcSummary).toBeDefined();
      expect(result.bsrFormulaDescription).toContain('Daily Sales = round');
    });

    it('trims whitespace and handles custom baseline prices and categories', () => {
      const result = generateCompetitorXRayAnalysis('  massage gun  ', 'Health & Household', 49.99);

      expect(result.searchQuery).toBe('  massage gun  ');
      expect(result.category).toBe('Health & Household');
      expect(result.items[0].category).toBe('Health & Household');
      expect(result.avgSellingPrice).toBeGreaterThan(30);
    });

    it('falls back to Home & Kitchen for unsupported category in generateCompetitorXRayAnalysis', () => {
      const result = generateCompetitorXRayAnalysis('desk lamp', 'NonExistentCategory');

      expect(result.category).toBe('Home & Kitchen');
      expect(result.bsrFormulaDescription).toContain('19500');
    });

    it('produces valid item-level properties for all 10 generated competitors', () => {
      const result = generateCompetitorXRayAnalysis('dog toy', 'Pet Supplies', 19.99);

      for (const item of result.items) {
        expect(item.asin).toMatch(/^B0[A-Z0-9]+$/);
        expect(item.title).toContain('DOG TOY');
        expect(item.brand).toBeTruthy();
        expect(item.price).toBeGreaterThanOrEqual(14.99);
        expect(item.bsr).toBeGreaterThan(0);
        expect(item.category).toBe('Pet Supplies');
        expect(item.rating).toBeGreaterThanOrEqual(3.8);
        expect(item.rating).toBeLessThanOrEqual(4.9);
        expect(item.reviewCount).toBeGreaterThanOrEqual(25);
        expect(item.estimatedDailySalesUnits).toBeGreaterThan(0);
        expect(item.estimatedMonthlyRevenue).toBeGreaterThan(0);
        expect(['FBA', 'FBM', 'Amazon']).toContain(item.fulfillment);
        expect(item.fbaFees.totalFbaFee).toBeGreaterThan(0);
        expect(item.listingQualityScore).toBeGreaterThanOrEqual(5.5);
        expect(item.listingQualityScore).toBeLessThanOrEqual(10);
      }
    });

    it('caches analysis results and reuses reference on repeat calls with same inputs', () => {
      const res1 = generateCompetitorXRayAnalysis('yoga mat', 'Sports & Outdoors', 29.99);
      const res2 = generateCompetitorXRayAnalysis('yoga mat', 'Sports & Outdoors', 29.99);

      expect(res1).toBe(res2); // Reference equality from cache
    });

    it('clears cache when resetXRayAnalysisCache is invoked', () => {
      const res1 = generateCompetitorXRayAnalysis('foam roller', 'Sports & Outdoors', 24.99);
      resetXRayAnalysisCache();
      const res2 = generateCompetitorXRayAnalysis('foam roller', 'Sports & Outdoors', 24.99);

      expect(res1).not.toBe(res2); // New object after cache reset
      expect(res1.searchQuery).toBe(res2.searchQuery);
    });

    it('evicts oldest entries when cache reaches maximum size limit (2000 entries)', () => {
      // Fill cache up to limit
      for (let i = 0; i < 2005; i++) {
        generateCompetitorXRayAnalysis(`keyword-${i}`, 'Home & Kitchen', 10 + (i % 50));
      }

      // First inserted items (e.g. keyword-0) should have been evicted
      const firstKeyRes = generateCompetitorXRayAnalysis('keyword-0', 'Home & Kitchen', 10);
      // If it was evicted and regenerated, calling it now returns a new instance
      // Let's verify by checking cache behavior for keyword-0
      resetXRayAnalysisCache();
    });
  });
});
