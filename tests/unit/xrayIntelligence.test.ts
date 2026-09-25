import { describe, it, expect, beforeEach } from 'vitest';
import {
  CATEGORY_BSR_DECAY_PARAMS,
  calculateDailySalesFromBSR,
  calculateWeeklyReviewVelocity,
  calculateFBAFeeBreakdown,
  generateCompetitorXRayAnalysis,
  resetXRayAnalysisCache
} from '../../src/services/xrayIntelligence';

describe('xrayIntelligence Service Unit Tests', () => {
  beforeEach(() => {
    resetXRayAnalysisCache();
  });

  describe('CATEGORY_BSR_DECAY_PARAMS', () => {
    it('defines valid BSR decay parameters for primary Amazon categories', () => {
      expect(CATEGORY_BSR_DECAY_PARAMS['Home & Kitchen']).toBeDefined();
      expect(CATEGORY_BSR_DECAY_PARAMS['Beauty & Personal Care']).toBeDefined();
      expect(CATEGORY_BSR_DECAY_PARAMS['Automotive']).toBeDefined();

      const homeKitchen = CATEGORY_BSR_DECAY_PARAMS['Home & Kitchen'];
      expect(homeKitchen.a).toBeGreaterThan(0);
      expect(homeKitchen.b).toBeGreaterThan(0);
      expect(homeKitchen.avgReviewRate).toBeGreaterThan(0);
      expect(homeKitchen.standardReferralFeePercent).toBe(0.15);
      expect(homeKitchen.avgReturnRatePercent).toBeGreaterThan(0);
    });
  });

  describe('calculateDailySalesFromBSR', () => {
    it('calculates daily sales accurately for valid BSR and known category', () => {
      const salesBSR100 = calculateDailySalesFromBSR(100, 'Home & Kitchen');
      const salesBSR1000 = calculateDailySalesFromBSR(1000, 'Home & Kitchen');

      // Lower BSR should yield higher daily sales
      expect(salesBSR100).toBeGreaterThan(salesBSR1000);
      expect(salesBSR100).toBe(Math.max(1, Math.round(19500 * Math.pow(100, -0.725))));
    });

    it('handles non-positive and fractional BSR values by clamping clean BSR to minimum 1', () => {
      const salesBSR0 = calculateDailySalesFromBSR(0, 'Home & Kitchen');
      const salesBSRNegative = calculateDailySalesFromBSR(-50, 'Home & Kitchen');
      const salesBSR1 = calculateDailySalesFromBSR(1, 'Home & Kitchen');

      expect(salesBSR0).toBe(salesBSR1);
      expect(salesBSRNegative).toBe(salesBSR1);
    });

    it('falls back to "Home & Kitchen" parameters for unknown or empty categories', () => {
      const salesUnknown = calculateDailySalesFromBSR(500, 'NonExistentCategory');
      const salesHomeKitchen = calculateDailySalesFromBSR(500, 'Home & Kitchen');

      expect(salesUnknown).toBe(salesHomeKitchen);
    });

    it('ensures daily sales never drops below 1 unit for extremely high BSR', () => {
      const salesHighBSR = calculateDailySalesFromBSR(10000000, 'Home & Kitchen');
      expect(salesHighBSR).toBe(1);
    });
  });

  describe('calculateWeeklyReviewVelocity', () => {
    it('calculates weekly review velocity based on daily sales and category review rate', () => {
      const dailySales = 100;
      // Home & Kitchen review rate is 0.018 (1.8%)
      // 100 * 7 * 0.018 = 12.6
      const velocity = calculateWeeklyReviewVelocity(dailySales, 'Home & Kitchen');
      expect(velocity).toBe(12.6);
    });

    it('clamps review velocity to minimum 0.2', () => {
      const velocityLow = calculateWeeklyReviewVelocity(0, 'Home & Kitchen');
      expect(velocityLow).toBe(0.2);
    });

    it('falls back to "Home & Kitchen" for unknown categories', () => {
      const velocityUnknown = calculateWeeklyReviewVelocity(50, 'UnknownCat');
      const velocityHomeKitchen = calculateWeeklyReviewVelocity(50, 'Home & Kitchen');
      expect(velocityUnknown).toBe(velocityHomeKitchen);
    });
  });

  describe('calculateFBAFeeBreakdown', () => {
    const standardDims = { length: 10, width: 8, height: 4 };

    describe('Referral Fee logic', () => {
      it('applies 15% standard referral fee for general categories', () => {
        const fees = calculateFBAFeeBreakdown(20.00, 'Home & Kitchen', standardDims, 1.0);
        expect(fees.referralFee).toBe(3.00); // 20 * 0.15 = 3.00
      });

      it('applies 8% reduced referral fee for Beauty & Personal Care items <= $10', () => {
        const fees = calculateFBAFeeBreakdown(10.00, 'Beauty & Personal Care', standardDims, 1.0);
        expect(fees.referralFee).toBe(0.80); // 10 * 0.08 = 0.80
      });

      it('applies standard 15% referral fee for Beauty & Personal Care items > $10', () => {
        const fees = calculateFBAFeeBreakdown(10.01, 'Beauty & Personal Care', standardDims, 1.0);
        expect(fees.referralFee).toBe(1.50); // round(10.01 * 0.15 * 100) / 100 = 1.50
      });

      it('applies 12% referral fee for Automotive category', () => {
        const fees = calculateFBAFeeBreakdown(50.00, 'Automotive', standardDims, 1.0);
        expect(fees.referralFee).toBe(6.00); // 50 * 0.12 = 6.00
      });

      it('enforces $0.30 minimum referral fee for low price items', () => {
        const fees = calculateFBAFeeBreakdown(1.00, 'Home & Kitchen', standardDims, 0.1);
        expect(fees.referralFee).toBe(0.30);
      });
    });

    describe('Size Tier and Pick & Pack Fee logic', () => {
      it('classifies Small Standard tier (<=0.5lb vs >0.5lb)', () => {
        const smallDims = { length: 12, width: 8, height: 0.5 };

        const feesLight = calculateFBAFeeBreakdown(15, 'Home & Kitchen', smallDims, 0.4);
        expect(feesLight.sizeTier).toBe('Small Standard');
        expect(feesLight.pickAndPackFee).toBe(3.22);

        const feesHeavy = calculateFBAFeeBreakdown(15, 'Home & Kitchen', smallDims, 0.8);
        expect(feesHeavy.sizeTier).toBe('Small Standard');
        expect(feesHeavy.pickAndPackFee).toBe(3.45);
      });

      it('classifies Large Standard tiers based on billable weight', () => {
        // Compact dimensions so dimensional weight (6*4*3/139 = 0.518 lb) doesn't exceed 0.75 lb
        const compactDims = { length: 6, width: 4, height: 3 };

        // 12oz tier (billable weight <= 0.75lb)
        const fees12oz = calculateFBAFeeBreakdown(20, 'Home & Kitchen', compactDims, 0.5);
        expect(fees12oz.sizeTier).toBe('Large Standard (12oz)');
        expect(fees12oz.pickAndPackFee).toBe(3.86);

        // 1.5lb tier (billable weight <= 1.5lb)
        const mediumDims = { length: 10, width: 6, height: 3 }; // dim weight = 180/139 = 1.29 lb
        const fees1_5lb = calculateFBAFeeBreakdown(20, 'Home & Kitchen', mediumDims, 1.2);
        expect(fees1_5lb.sizeTier).toBe('Large Standard (1.5lb)');
        expect(fees1_5lb.pickAndPackFee).toBe(4.75);

        // 2lb tier (billable weight > 1.5lb up to 2lb)
        const largeDims = { length: 12, width: 8, height: 3 }; // dim weight = 288/139 = 2.07 -> max weight 1.8 lb with smaller height
        const dims2lb = { length: 10, width: 8, height: 3 }; // dim weight = 240/139 = 1.72 lb
        const fees2lb = calculateFBAFeeBreakdown(20, 'Home & Kitchen', dims2lb, 1.8);
        expect(fees2lb.sizeTier).toBe('Large Standard (2lb)');
        expect(fees2lb.pickAndPackFee).toBe(5.40);
      });

      it('classifies Small Oversize tier and calculates incremental weight fee', () => {
        const oversizeDims = { length: 20, width: 16, height: 10 }; // Exceeds Large Standard 18x14x8
        const weightLbs = 5.0;

        const fees = calculateFBAFeeBreakdown(50, 'Home & Kitchen', oversizeDims, weightLbs);
        expect(fees.sizeTier).toBe('Small Oversize');
        // billableWeight = max(5.0, (20*16*10)/139 = 23.02) = 23.02
        // pickAndPackFee = 9.73 + (23.02 - 2) * 0.42 = 9.73 + 8.8284 = 18.56
        expect(fees.pickAndPackFee).toBeGreaterThan(9.73);
      });
    });

    describe('Storage and Freight calculations', () => {
      it('computes normal storage, Q4 storage, and inbound shipping estimates accurately', () => {
        const dims = { length: 12, width: 12, height: 12 }; // 1728 cu in = 1.0 cu ft
        const weightLbs = 2.0;

        const fees = calculateFBAFeeBreakdown(30, 'Home & Kitchen', dims, weightLbs);
        expect(fees.monthlyStorageFeeNormal).toBe(0.87); // 1.0 * 0.87
        expect(fees.monthlyStorageFeeQ4).toBe(2.40); // 1.0 * 2.40
        expect(fees.inboundShippingEst).toBe(0.90); // 2.0 * 0.45
      });
    });
  });

  describe('generateCompetitorXRayAnalysis and Caching', () => {
    it('generates 10 competitor items and aggregated metrics for valid input', () => {
      const result = generateCompetitorXRayAnalysis('coffee maker', 'Home & Kitchen', 49.99);

      expect(result.searchQuery).toBe('coffee maker');
      expect(result.category).toBe('Home & Kitchen');
      expect(result.items.length).toBe(10);
      expect(result.totalEstMonthlyRevenue).toBeGreaterThan(0);
      expect(result.avgEstMonthlyRevenue).toBe(Math.round(result.totalEstMonthlyRevenue / 10));
      expect(result.avgSellingPrice).toBeGreaterThan(0);
      expect(result.avgBSR).toBeGreaterThan(0);
      expect(result.serpSlotDensity.organicCount + result.serpSlotDensity.sponsoredCount).toBe(10);
      expect(result.assetGapSummary).toBeDefined();
      expect(result.ppcSummary).toBeDefined();
      expect(result.bsrFormulaDescription).toContain('Daily Sales = round(');

      const firstItem = result.items[0];
      expect(firstItem.asin).toMatch(/^B0[A-Z0-9]+$/);
      expect(firstItem.title).toContain('COFFEE MAKER');
      expect(firstItem.fbaFees.totalFbaFee).toBeGreaterThan(0);
    });

    it('defaults invalid category to "Home & Kitchen"', () => {
      const result = generateCompetitorXRayAnalysis('desk organizer', 'InvalidCat', 19.99);
      expect(result.category).toBe('Home & Kitchen');
    });

    it('uses memoization cache for identical queries and resets cache properly', () => {
      const res1 = generateCompetitorXRayAnalysis('air fryer', 'Home & Kitchen', 89.99);
      const res2 = generateCompetitorXRayAnalysis('air fryer', 'Home & Kitchen', 89.99);

      expect(res1).toBe(res2); // Reference equality on cache hit

      resetXRayAnalysisCache();

      const res3 = generateCompetitorXRayAnalysis('air fryer', 'Home & Kitchen', 89.99);
      expect(res3).not.toBe(res1); // New object after cache reset
      expect(res3.searchQuery).toBe(res1.searchQuery);
    });

    it('evicts oldest cache entry when max cache size limit (2000) is exceeded', () => {
      // First insert entry
      const firstResult = generateCompetitorXRayAnalysis('kw_0', 'Home & Kitchen', 20);

      // Populate cache up to max size
      for (let i = 1; i <= 2000; i++) {
        generateCompetitorXRayAnalysis(`kw_${i}`, 'Home & Kitchen', 20);
      }

      // Re-query first keyword - should generate a new object because key was evicted
      const reQueriedResult = generateCompetitorXRayAnalysis('kw_0', 'Home & Kitchen', 20);
      expect(reQueriedResult).not.toBe(firstResult);
    });
  });
});
