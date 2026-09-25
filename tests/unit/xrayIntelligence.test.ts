import { describe, it, expect, beforeEach } from 'vitest';
import {
  CATEGORY_BSR_DECAY_PARAMS,
  calculateDailySalesFromBSR,
  calculateWeeklyReviewVelocity,
  calculateFBAFeeBreakdown,
  generateCompetitorXRayAnalysis,
  resetXRayAnalysisCache
} from '../../src/services/xrayIntelligence';

describe('xrayIntelligence Unit Tests', () => {
  beforeEach(() => {
    resetXRayAnalysisCache();
  });

  describe('CATEGORY_BSR_DECAY_PARAMS configuration', () => {
    it('defines decay and fee parameters for standard Amazon categories', () => {
      expect(CATEGORY_BSR_DECAY_PARAMS['Home & Kitchen']).toBeDefined();
      expect(CATEGORY_BSR_DECAY_PARAMS['Beauty & Personal Care']).toBeDefined();
      expect(CATEGORY_BSR_DECAY_PARAMS['Automotive']).toBeDefined();

      expect(CATEGORY_BSR_DECAY_PARAMS['Home & Kitchen'].standardReferralFeePercent).toBe(0.15);
      expect(CATEGORY_BSR_DECAY_PARAMS['Automotive'].standardReferralFeePercent).toBe(0.12);
    });
  });

  describe('calculateDailySalesFromBSR', () => {
    it('calculates estimated daily units using power-law decay formula: a * BSR^(-b)', () => {
      // Home & Kitchen: a=19500, b=0.725
      // BSR = 100 -> 19500 * (100 ^ -0.725) = 19500 / 28.1838 ~ 692 units/day
      const salesBsr100 = calculateDailySalesFromBSR(100, 'Home & Kitchen');
      expect(salesBsr100).toBe(692);

      // Higher BSR (rank 5000) yields lower daily sales
      const salesBsr5000 = calculateDailySalesFromBSR(5000, 'Home & Kitchen');
      expect(salesBsr5000).toBeLessThan(salesBsr100);
      expect(salesBsr5000).toBeGreaterThan(0);
    });

    it('falls back to "Home & Kitchen" params when unknown category is supplied', () => {
      const salesUnknown = calculateDailySalesFromBSR(100, 'NonExistentCategory' as any);
      const salesHome = calculateDailySalesFromBSR(100, 'Home & Kitchen');
      expect(salesUnknown).toBe(salesHome);
    });

    it('handles edge case inputs gracefully (BSR = 0, negative numbers, floats)', () => {
      // BSR = 0 or negative cleanBSR is capped at Math.max(1, Math.round(bsr))
      const salesZero = calculateDailySalesFromBSR(0, 'Home & Kitchen');
      const salesOne = calculateDailySalesFromBSR(1, 'Home & Kitchen');
      expect(salesZero).toBe(salesOne);

      const salesNegative = calculateDailySalesFromBSR(-50, 'Home & Kitchen');
      expect(salesNegative).toBe(salesOne);

      const salesFloat = calculateDailySalesFromBSR(99.8, 'Home & Kitchen');
      expect(salesFloat).toBe(salesBsr100ForFloatComparison());
    });

    function salesBsr100ForFloatComparison() {
      return calculateDailySalesFromBSR(100, 'Home & Kitchen');
    }
  });

  describe('calculateWeeklyReviewVelocity', () => {
    it('calculates review velocity from daily sales and organic review conversion rate', () => {
      // Beauty & Personal Care avgReviewRate = 0.024
      // Daily Sales 100 -> 100 * 7 * 0.024 = 16.8 reviews/week
      const velocity = calculateWeeklyReviewVelocity(100, 'Beauty & Personal Care');
      expect(velocity).toBe(16.8);
    });

    it('enforces a lower bound floor of 0.2 reviews/week for low sales volume', () => {
      const velocityLow = calculateWeeklyReviewVelocity(0.01, 'Office Products');
      expect(velocityLow).toBe(0.2);
    });

    it('falls back to "Home & Kitchen" params when unknown category is supplied', () => {
      const velocityUnknown = calculateWeeklyReviewVelocity(100, 'UnknownCat' as any);
      const velocityHome = calculateWeeklyReviewVelocity(100, 'Home & Kitchen');
      expect(velocityUnknown).toBe(velocityHome);
    });
  });

  describe('calculateFBAFeeBreakdown', () => {
    describe('Referral Fee logic', () => {
      it('applies standard 15% referral fee rate by default', () => {
        const fees = calculateFBAFeeBreakdown(100, 'Home & Kitchen', { length: 10, width: 8, height: 2 }, 1.0);
        expect(fees.referralFee).toBe(15.00);
      });

      it('applies reduced 8% referral fee rate for Beauty & Personal Care when price <= $10', () => {
        const feesUnder10 = calculateFBAFeeBreakdown(9.99, 'Beauty & Personal Care', { length: 5, width: 4, height: 1 }, 0.5);
        expect(feesUnder10.referralFee).toBe(0.80); // round(9.99 * 0.08 * 100) / 100 = 0.80

        const feesOver10 = calculateFBAFeeBreakdown(10.01, 'Beauty & Personal Care', { length: 5, width: 4, height: 1 }, 0.5);
        expect(feesOver10.referralFee).toBe(1.50); // 15% standard rate when > $10
      });

      it('applies 12% referral fee rate for Automotive category', () => {
        const feesAuto = calculateFBAFeeBreakdown(50, 'Automotive', { length: 10, width: 8, height: 2 }, 1.0);
        expect(feesAuto.referralFee).toBe(6.00); // 50 * 0.12 = 6.00
      });

      it('enforces a minimum referral fee floor of $0.30 for low-priced items', () => {
        const feesCheap = calculateFBAFeeBreakdown(1.00, 'Home & Kitchen', { length: 5, width: 4, height: 1 }, 0.1);
        expect(feesCheap.referralFee).toBe(0.30); // Max(0.30, 1.00 * 0.15 = 0.15) = 0.30
      });
    });

    describe('Size tier classification & Pick & Pack Fees', () => {
      it('classifies as "Small Standard" (<= 15x12x0.75 in, <= 1.0 lb)', () => {
        // Weight <= 0.5 lb -> $3.22
        const feesLight = calculateFBAFeeBreakdown(20, 'Home & Kitchen', { length: 10, width: 8, height: 0.5 }, 0.4);
        expect(feesLight.sizeTier).toBe('Small Standard');
        expect(feesLight.pickAndPackFee).toBe(3.22);

        // Weight > 0.5 lb (up to 1.0 lb) -> $3.45
        const feesHeavy = calculateFBAFeeBreakdown(20, 'Home & Kitchen', { length: 10, width: 8, height: 0.5 }, 0.8);
        expect(feesHeavy.sizeTier).toBe('Small Standard');
        expect(feesHeavy.pickAndPackFee).toBe(3.45);
      });

      it('classifies as "Large Standard" tiers (<= 18x14x8 in, <= 2.0 lb)', () => {
        // Billable weight <= 0.75 lb -> Large Standard (12oz) -> $3.86
        // Dim: 8x6x2 -> 96/139 = 0.69 lb billable weight
        const fees12oz = calculateFBAFeeBreakdown(25, 'Home & Kitchen', { length: 8, width: 6, height: 2 }, 0.6);
        expect(fees12oz.sizeTier).toBe('Large Standard (12oz)');
        expect(fees12oz.pickAndPackFee).toBe(3.86);

        // Billable weight <= 1.5 lb -> Large Standard (1.5lb) -> $4.75
        // Dim: 12x8x2 -> 192/139 = 1.38 lb billable weight
        const fees1_5lb = calculateFBAFeeBreakdown(25, 'Home & Kitchen', { length: 12, width: 8, height: 2 }, 1.2);
        expect(fees1_5lb.sizeTier).toBe('Large Standard (1.5lb)');
        expect(fees1_5lb.pickAndPackFee).toBe(4.75);

        // Billable weight > 1.5 lb (up to 2 lb) -> Large Standard (2lb) -> $5.40
        const fees2lb = calculateFBAFeeBreakdown(25, 'Home & Kitchen', { length: 12, width: 8, height: 2 }, 1.8);
        expect(fees2lb.sizeTier).toBe('Large Standard (2lb)');
        expect(fees2lb.pickAndPackFee).toBe(5.40);
      });

      it('classifies as "Small Oversize" when exceeding standard dimensions or weight (>2 lb)', () => {
        // Dimensions 20x10x5 exceeds 18in limit -> Small Oversize
        // Billable weight: dimensionalWeight = (20*10*5)/139 = 1000/139 ~ 7.194 lb
        // Pick & Pack fee = 9.73 + (7.194 - 2) * 0.42 ~ 9.73 + 2.18 = 11.91
        const feesOversize = calculateFBAFeeBreakdown(50, 'Home & Kitchen', { length: 20, width: 10, height: 5 }, 3.0);
        expect(feesOversize.sizeTier).toBe('Small Oversize');
        expect(feesOversize.pickAndPackFee).toBeGreaterThan(9.73);
      });
    });

    describe('Storage fees & Inbound Shipping estimates', () => {
      it('calculates Jan-Sep normal vs Q4 storage fees based on cubic volume', () => {
        // Dimensions 12x12x12 = 1728 cu in = 1 cubic foot
        const fees1CuFt = calculateFBAFeeBreakdown(30, 'Home & Kitchen', { length: 12, width: 12, height: 12 }, 2.0);
        expect(fees1CuFt.monthlyStorageFeeNormal).toBe(0.87); // 1 cu ft * $0.87
        expect(fees1CuFt.monthlyStorageFeeQ4).toBe(2.40);     // 1 cu ft * $2.40
      });

      it('calculates inbound shipping estimate at $0.45 per lb', () => {
        const fees2lb = calculateFBAFeeBreakdown(30, 'Home & Kitchen', { length: 10, width: 8, height: 2 }, 2.0);
        expect(fees2lb.inboundShippingEst).toBe(0.90); // 2 lb * $0.45
      });

      it('sums total FBA fee accurately', () => {
        const fees = calculateFBAFeeBreakdown(20, 'Home & Kitchen', { length: 10, width: 8, height: 2 }, 1.0);
        const expectedSum = Math.round((fees.referralFee + fees.pickAndPackFee + fees.monthlyStorageFeeNormal + fees.inboundShippingEst) * 100) / 100;
        expect(fees.totalFbaFee).toBe(expectedSum);
      });
    });
  });

  describe('generateCompetitorXRayAnalysis & Cache Management', () => {
    it('generates 10 competitor items with complete metrics and SERP slot density', () => {
      const result = generateCompetitorXRayAnalysis('french press coffee maker', 'Home & Kitchen', 29.99);

      expect(result.searchQuery).toBe('french press coffee maker');
      expect(result.category).toBe('Home & Kitchen');
      expect(result.items.length).toBe(10);

      expect(result.totalEstMonthlyRevenue).toBeGreaterThan(0);
      expect(result.avgSellingPrice).toBeGreaterThan(0);
      expect(result.serpSlotDensity.organicCount + result.serpSlotDensity.sponsoredCount).toBe(10);

      expect(result.assetGapSummary).toBeDefined();
      expect(result.bsrFormulaDescription).toContain('Daily Sales = round(19500 × BSR^(-0.725))');
      expect(result.ppcSummary).toBeDefined();
    });

    it('generates deterministic competitor data based on keyword character seed', () => {
      const res1 = generateCompetitorXRayAnalysis('stainless water bottle', 'Sports & Outdoors', 24.99);
      resetXRayAnalysisCache();
      const res2 = generateCompetitorXRayAnalysis('stainless water bottle', 'Sports & Outdoors', 24.99);

      expect(res2.items[0].asin).toBe(res1.items[0].asin);
      expect(res2.items[0].price).toBe(res1.items[0].price);
      expect(res2.totalEstMonthlyRevenue).toBe(res1.totalEstMonthlyRevenue);
    });

    it('falls back to "Home & Kitchen" when invalid category is passed', () => {
      const result = generateCompetitorXRayAnalysis('test item', 'InvalidCategoryName' as any, 19.99);
      expect(result.category).toBe('Home & Kitchen');
    });

    it('caches analysis results and resets cache with resetXRayAnalysisCache', () => {
      const res1 = generateCompetitorXRayAnalysis('yoga mat', 'Sports & Outdoors', 22.99);
      const res2 = generateCompetitorXRayAnalysis('yoga mat', 'Sports & Outdoors', 22.99);

      // Warm lookup returns exact object reference
      expect(res2).toBe(res1);

      resetXRayAnalysisCache();
      const res3 = generateCompetitorXRayAnalysis('yoga mat', 'Sports & Outdoors', 22.99);
      expect(res3).not.toBe(res1);
      expect(res3.searchQuery).toBe(res1.searchQuery);
    });

    it('evicts oldest entries when cache exceeds XRAY_ANALYSIS_CACHE_MAX_SIZE (2000)', () => {
      // Seed first entry
      const firstResult = generateCompetitorXRayAnalysis('keyword_0', 'Home & Kitchen', 20.00);

      // Fill cache up to capacity (2,000 entries)
      for (let i = 1; i <= 2000; i++) {
        generateCompetitorXRayAnalysis(`keyword_${i}`, 'Home & Kitchen', 20.00);
      }

      // keyword_0 should have been evicted when the 2001st entry was added
      const reQueriedFirstResult = generateCompetitorXRayAnalysis('keyword_0', 'Home & Kitchen', 20.00);
      expect(reQueriedFirstResult).not.toBe(firstResult);
    });
  });
});
