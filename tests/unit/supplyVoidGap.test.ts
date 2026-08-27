import { describe, it, expect } from 'vitest';
import { calculateSupplyVoidOpportunity, segmentPage1Competitors } from '../../src/services/blueOceanMethodEngine';

describe('Supply-Void Gap Opportunity & New Entrant Modeling', () => {
  it('triggers prime supply-void flag when <= 3 competitors sell >= 300 units/mo each', () => {
    const directSellersCount = 3;
    const totalDirectSales = 1050; // 350 units/mo each
    const substituteInjectionsCount = 4;
    const substituteFormFactors = ['capsules', 'gummies'];

    const result = calculateSupplyVoidOpportunity(
      directSellersCount,
      totalDirectSales,
      substituteInjectionsCount,
      substituteFormFactors
    );

    expect(result.isSupplyVoidGap).toBe(true);
    expect(result.statusBadge).toContain('🎯 PRIME SUPPLY-VOID GAP');
    expect(result.statusText).toContain('Extreme Gap');
    expect(result.statusText).toContain('Only 3 direct sellers');
  });

  it('projects a realistic floor of >= 100 - 250 units/mo for a 4th entrant entering a 3-competitor void', () => {
    // 3 competitors selling 300, 350, 400 units/mo (total = 1050)
    const directSellersCount = 3;
    const totalDirectSales = 1050;

    const result = calculateSupplyVoidOpportunity(
      directSellersCount,
      totalDirectSales
    );

    // Base Market Share = 1050 / (3 + 1) = 262.5
    expect(result.baseMarketShare).toBeCloseTo(262.5, 1);

    // Conservative = max(100, round(262.5 * 0.65)) = max(100, 171) = 171
    expect(result.conservativeProjectedSales).toBeGreaterThanOrEqual(100);
    expect(result.conservativeProjectedSales).toBe(171);

    // Optimistic = round(262.5 * 1.10) = 289
    expect(result.optimisticProjectedSales).toBeGreaterThanOrEqual(250);
    expect(result.optimisticProjectedSales).toBe(289);

    expect(result.projectedSalesText).toContain('Projected 4th Entrant Sales');
    expect(result.projectedSalesText).toContain('~171 – 289 units/mo');
  });

  it('correctly categorizes substitute spillover demand from capsules/gummies', () => {
    const result = calculateSupplyVoidOpportunity(2, 800, 5, ['capsules', 'gummies']);

    expect(result.categorySpilloverText).toContain('Category Spillover: Strong substitute demand from capsules/gummies');
  });

  it('integrates supply void opportunity in Page 1 competitor segmentation', () => {
    const mockListings = [
      { title: 'NutraPure Berberine Powder Pure Formula 200g', boughtPastMonth: 400 },
      { title: 'PeakForm Berberine Powder Supplement', boughtPastMonth: 350 },
      { title: 'Organic Berberine Capsule Complex 120ct', boughtPastMonth: 1200 },
      { title: 'Berberine Gummies 60ct Natural Berry', boughtPastMonth: 900 },
      { title: 'Herbal Supplement Tea Infusion', boughtPastMonth: 150 }
    ];

    const breakdown = segmentPage1Competitors(mockListings, 'berberine powder');

    expect(breakdown.directCompetitorsCount).toBe(2);
    expect(breakdown.supplyVoidOpportunity.isSupplyVoidGap).toBe(true);
    expect(breakdown.supplyVoidOpportunity.conservativeProjectedSales).toBeGreaterThanOrEqual(100);
  });
});
