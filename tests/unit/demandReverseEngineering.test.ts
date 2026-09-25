import { describe, it, expect } from 'vitest';
import {
  calculateMonthlySalesFromBSR,
  estimateListingMonthlySales,
  reverseEngineerDemandFromSales,
  detectSubstituteSpillover
} from '../../src/services/blueOceanMethodEngine';
import {
  getCategoryBsrParams,
  resetCategoryBsrParamCache
} from '../../src/services/demandReverseEngineering';

describe('Category-Specific BSR to Monthly Unit Sales Model', () => {
  it('should calculate Grocery & Gourmet Food high velocity curve accurately', () => {
    // Grocery & Gourmet Food: BSR 1,000 ≈ 3,200 units/mo; BSR 10,000 ≈ 450 units/mo
    const bsr1k = calculateMonthlySalesFromBSR(1000, 'Grocery & Gourmet Food');
    const bsr10k = calculateMonthlySalesFromBSR(10000, 'Grocery & Gourmet Food');

    expect(bsr1k).toBeGreaterThanOrEqual(3100);
    expect(bsr1k).toBeLessThanOrEqual(3300);
    expect(bsr10k).toBeGreaterThanOrEqual(420);
    expect(bsr10k).toBeLessThanOrEqual(480);
  });

  it('should calculate Health & Household very high velocity curve accurately', () => {
    // Health & Household: BSR 1,000 ≈ 4,500 units/mo; BSR 10,000 ≈ 650 units/mo
    const bsr1k = calculateMonthlySalesFromBSR(1000, 'Health & Household');
    const bsr10k = calculateMonthlySalesFromBSR(10000, 'Health & Household');

    expect(bsr1k).toBeGreaterThanOrEqual(4400);
    expect(bsr1k).toBeLessThanOrEqual(4600);
    expect(bsr10k).toBeGreaterThanOrEqual(620);
    expect(bsr10k).toBeLessThanOrEqual(680);
  });

  it('should calculate Home & Kitchen moderate velocity curve accurately', () => {
    // Home & Kitchen: BSR 1,000 ≈ 2,800 units/mo; BSR 10,000 ≈ 380 units/mo
    const bsr1k = calculateMonthlySalesFromBSR(1000, 'Home & Kitchen');
    const bsr10k = calculateMonthlySalesFromBSR(10000, 'Home & Kitchen');

    expect(bsr1k).toBeGreaterThanOrEqual(2700);
    expect(bsr1k).toBeLessThanOrEqual(2900);
    expect(bsr10k).toBeGreaterThanOrEqual(360);
    expect(bsr10k).toBeLessThanOrEqual(400);
  });

  it('should calculate Tools & Home Improvement lower velocity curve accurately', () => {
    // Tools & Home Improvement: BSR 1,000 ≈ 1,800 units/mo; BSR 10,000 ≈ 220 units/mo
    const bsr1k = calculateMonthlySalesFromBSR(1000, 'Tools & Home Improvement');
    const bsr10k = calculateMonthlySalesFromBSR(10000, 'Tools & Home Improvement');

    expect(bsr1k).toBeGreaterThanOrEqual(1750);
    expect(bsr1k).toBeLessThanOrEqual(1850);
    expect(bsr10k).toBeGreaterThanOrEqual(200);
    expect(bsr10k).toBeLessThanOrEqual(240);
  });
});

describe('Fallback Priority Chain', () => {
  it('should prioritize Primary real scraped badge over BSR and Review count', () => {
    const res = estimateListingMonthlySales({
      boughtPastMonth: 3000,
      bsr: 1000,
      reviewCount: 500
    }, 'Home & Kitchen');

    expect(res.source).toBe('PRIMARY_BADGE');
    expect(res.estimatedMonthlySales).toBe(3000);
    expect(res.basis).toContain('Real scraped Amazon badge');
  });

  it('should fall back to Secondary BSR Power-Law Curve when badge is absent', () => {
    const res = estimateListingMonthlySales({
      boughtPastMonth: 0,
      bsr: 1000,
      reviewCount: 500
    }, 'Health & Household');

    expect(res.source).toBe('SECONDARY_BSR');
    expect(res.estimatedMonthlySales).toBeGreaterThanOrEqual(4400);
    expect(res.basis).toContain('Scraped BSR');
  });

  it('should fall back to Tertiary Review Count x Multiplier when badge and BSR are absent', () => {
    const res = estimateListingMonthlySales({
      boughtPastMonth: 0,
      bsr: 0,
      reviewCount: 400
    }, 'Tools & Home Improvement');

    expect(res.source).toBe('TERTIARY_REVIEW');
    expect(res.estimatedMonthlySales).toBe(300); // 400 * 0.75
    expect(res.basis).toContain('Competitor Review Count');
  });
});

describe('Demand Reverse-Engineering & Substitute Spillover', () => {
  it('should convert 650 direct monthly sales velocity into realistic search volume range', () => {
    const result = reverseEngineerDemandFromSales(650, 86000, 1800);
    expect(result.estimatedSearchVolumeLow).toBeGreaterThan(4500);
    expect(result.estimatedSearchVolumeHigh).toBeLessThan(13000);
    expect(result.verificationSources.liveSerpSales).toBe(650);
  });

  it('should detect substitute spillover when substitute volume >= 5,000 and direct sellers <= 5', () => {
    const spillover = detectSubstituteSpillover(5, 650, 23, 25000);
    expect(spillover.isSpilloverDetected).toBe(true);
    expect(spillover.alertTitle).toBe('SUBSTITUTE SPILLOVER ALERT');
    expect(spillover.alertText).toContain('Amazon is injecting 23 substitute products');
  });

  it('should NOT flag substitute spillover when direct competitors meet demand', () => {
    const balanced = detectSubstituteSpillover(12, 4500, 2, 800);
    expect(balanced.isSpilloverDetected).toBe(false);
  });
});

describe('Category BSR Parameter Resolution & Cache Isolation', () => {
  it('should resolve direct and fallback category parameters correctly and cache results', () => {
    resetCategoryBsrParamCache();

    const directGrocery = getCategoryBsrParams('Grocery & Gourmet Food');
    expect(directGrocery.category).toBe('Grocery & Gourmet Food');

    const fallbackHealth = getCategoryBsrParams('Health & Personal Care / Supplements');
    expect(fallbackHealth.category).toBe('Health & Household');

    const fallbackTools = getCategoryBsrParams('Tools & Hardware / Workshop');
    expect(fallbackTools.category).toBe('Tools & Home Improvement');

    const fallbackDefault = getCategoryBsrParams('Unrecognized Category');
    expect(fallbackDefault.category).toBe('Home & Kitchen');

    // Repeated call should return cached resolution
    const cachedHealth = getCategoryBsrParams('Health & Personal Care / Supplements');
    expect(cachedHealth).toBe(fallbackHealth);
  });

  it('should clear resolution cache when resetCategoryBsrParamCache is called', () => {
    resetCategoryBsrParamCache();

    const firstCall = getCategoryBsrParams('Custom Drugstore & HPC / Supplements');
    resetCategoryBsrParamCache();

    const secondCall = getCategoryBsrParams('Custom Drugstore & HPC / Supplements');
    expect(firstCall.category).toBe(secondCall.category);
  });
});
