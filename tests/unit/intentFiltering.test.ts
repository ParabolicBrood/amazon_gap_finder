import { describe, it, expect } from 'vitest';
import { extractIntentTokens } from '../../src/services/transformersIntentEngine';
import { segmentPage1Competitors, detectSubstituteSpillover } from '../../src/services/blueOceanMethodEngine';

describe('Intent-Filtered Search Volume Reverse Engineering & Substitute Spillover Detection', () => {
  it('should extract target form factor and modifiers from query', () => {
    const tokens = extractIntentTokens('organic berberine powder sugar free');
    expect(tokens.formFactor).toBe('powder');
    expect(tokens.attributes).toContain('organic');
    expect(tokens.attributes).toContain('sugar free');
    expect(tokens.coreNoun).toBe('berberine');
  });

  it('verifies that 10,000 capsule sales do not inflate a 1,000-unit powder search beyond 1,400–1,800 searches/mo', () => {
    const page1Listings = [
      // Group A (Direct Intent Matches - Powder) -> Total 1,000 units sold across 3 sellers
      { title: 'NutraPure Pure Berberine HCL Powder 100g', boughtPastMonth: 400 },
      { title: 'PeakForm Organic Berberine Supplement Powder', boughtPastMonth: 350 },
      { title: 'Zenith Labs Berberine Powder Unflavored', boughtPastMonth: 250 },

      // Group B (Injected Category Substitutes - Capsules) -> Total 10,000 units sold across 4 sellers
      { title: 'VitaLife Berberine 1200mg 60 Capsules', boughtPastMonth: 4000 },
      { title: 'HealthPro Berberine Supplement 180 Capsules', boughtPastMonth: 3000 },
      { title: 'OptiMax Berberine HCl 500mg Capsules', boughtPastMonth: 2000 },
      { title: 'DailyWell Pure Berberine 120 Capsules', boughtPastMonth: 1000 }
    ];

    const breakdown = segmentPage1Competitors(page1Listings, 'berberine powder');

    // Group A Direct Metrics
    expect(breakdown.targetFormFactor).toBe('powder');
    expect(breakdown.directSellersCount).toBe(3);
    expect(breakdown.directUnitsSold).toBe(1000);

    // Group B Substitute Metrics
    expect(breakdown.substituteInjectionsCount).toBe(4);
    expect(breakdown.substituteUnitsSold).toBe(10000);
    expect(breakdown.substituteFormFactors).toContain('capsule');

    // Search Volume Calculation strictly using Group A (1,000 powder units), ignoring 10,000 capsule sales
    expect(breakdown.calibratedSearchesLow).toBeGreaterThanOrEqual(1400);
    expect(breakdown.calibratedSearchesHigh).toBeLessThanOrEqual(1850);

    // Verify Total Niche Intent Capacity (~4,000 - 5,000 / mo)
    expect(breakdown.totalIntentCapacityLow).toBeGreaterThanOrEqual(4000);
    expect(breakdown.totalIntentCapacityHigh).toBeLessThanOrEqual(5000);

    // Unmet Demand & Substitute Spillover Tagging
    expect(breakdown.isHighUnmetDemand).toBe(true);
    expect(breakdown.statusTag).toBe('🎯 High Unmet Demand / Substitute Spillover');

    // UI Breakdown Text Formatting
    expect(breakdown.uiBreakdown.directSalesText).toContain('Direct Powder Sales: ~1,000 units/mo (3 active sellers)');
    expect(breakdown.uiBreakdown.categorySpilloverText).toContain('Total Category Spillover: ~10,000+ units/mo');
    expect(breakdown.uiBreakdown.calibratedSearchesText).toMatch(/1,400|1,429 – 1,800|1,818/);
    expect(breakdown.uiBreakdown.totalIntentCapacityText).toContain('Total Powder Intent Capacity: ~4,167+ / mo');
  });

  it('evaluates detectSubstituteSpillover helper correctly when substitute volume >= 5000 and direct sellers <= 4', () => {
    const spillover = detectSubstituteSpillover(3, 1000, 4, 10000);
    expect(spillover.isSpilloverDetected).toBe(true);
    expect(spillover.statusTag).toBe('🎯 High Unmet Demand / Substitute Spillover');
    expect(spillover.alertTitle).toBe('SUBSTITUTE SPILLOVER ALERT');
  });
});
