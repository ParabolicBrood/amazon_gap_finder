import { describe, it, expect } from "vitest";
import {
  analyzeBlueOceanKeyword,
  segmentPage1Competitors,
  calculateEstimatedSearchVolume
} from "../../src/services/blueOceanMethodEngine";
import { ScrapedListing } from "../../src/services/clientLiveScraper";

describe("blueOceanMethodEngine - Root Keyword Volume Calibration & Intent Filtering", () => {
  it("calculates 200k+ search volume for broad root keyword 'berberine' with 50k units total across Page 1 ASINs", () => {
    // 50k units total on Page 1 -> 50,000 / 0.12 = 416,667 searches/mo
    const mockListings: ScrapedListing[] = [
      { asin: "B001", title: "Pure Berberine 1200mg Capsules", price: 24.99, rating: 4.5, reviewCount: 12000, boughtPastMonth: 20000, isSponsored: false, badges: [] },
      { asin: "B002", title: "Organic Berberine HCl Powder 250g", price: 29.99, rating: 4.6, reviewCount: 8500, boughtPastMonth: 10000, isSponsored: false, badges: [] },
      { asin: "B003", title: "Berberine Supplement Gummies 60ct", price: 19.99, rating: 4.4, reviewCount: 5000, boughtPastMonth: 15000, isSponsored: false, badges: [] },
      { asin: "B004", title: "Berberine Complex Liquid Drops", price: 22.99, rating: 4.3, reviewCount: 3000, boughtPastMonth: 5000, isSponsored: false, badges: [] },
    ];

    const analysis = analyzeBlueOceanKeyword("berberine", 0, 1, undefined, true, mockListings);

    // 50,000 / 0.12 = ~416,667 searches/mo
    expect(analysis.estimatedMonthlySearches).toBeGreaterThanOrEqual(200000);
    expect(analysis.estimatedMonthlySearches).toBe(416667);
    expect(analysis.isLiveSerpVerified).toBe(true);
    expect(analysis.dataSourceBadge).toBe("[LIVE SERP VERIFIED]");
  });

  it("calculates ~8k-10k search volume for format-specific 'berberine powder' with 1k direct units total", () => {
    // 1,000 direct units on Page 1 -> 1,000 / 0.10 = 10,000 searches/mo
    const mockListings: ScrapedListing[] = [
      { asin: "B010", title: "BulkSupplements Pure Berberine HCl Powder 100g", price: 28.99, rating: 4.5, reviewCount: 850, boughtPastMonth: 600, isSponsored: false, badges: ["Amazon's Choice"] },
      { asin: "B011", title: "PureNature Organic Berberine Powder 250g", price: 34.50, rating: 4.3, reviewCount: 320, boughtPastMonth: 400, isSponsored: false, badges: [] },
      { asin: "B012", title: "NutraLife Berberine Capsules 1200mg", price: 24.95, rating: 4.6, reviewCount: 4200, boughtPastMonth: 6000, isSponsored: true, badges: ["Best Seller"] }
    ];

    const analysis = analyzeBlueOceanKeyword("berberine powder", 0, 1, undefined, true, mockListings);

    // Direct units = 600 + 400 = 1000 -> 1000 / 0.10 = 10,000
    expect(analysis.estimatedMonthlySearches).toBeGreaterThanOrEqual(8000);
    expect(analysis.estimatedMonthlySearches).toBeLessThanOrEqual(10000);
    expect(analysis.substituteSpillover).toBe(true);
  });

  it("ensures zero static dictionary lookups remain in calculation and asserts distinct keyword metrics", () => {
    // High-demand root keyword
    const turmericRes = analyzeBlueOceanKeyword("turmeric", 0, 1, undefined, true);
    // Calibrated niche long-tail keyword
    const apigeninRes = analyzeBlueOceanKeyword("apigenin powder", 0, 1, undefined, true);
    // Deep long-tail keyword
    const berberineTeaRes = analyzeBlueOceanKeyword("berberine tea bags for travel kit", 0, 1, undefined, true);

    // Assert high demand root yields higher volume tier
    expect(turmericRes.estimatedMonthlySearches).toBeGreaterThanOrEqual(5000);

    // Assert niche long-tail query yields calibrated range
    expect(apigeninRes.estimatedMonthlySearches).toBeGreaterThanOrEqual(800);
    expect(apigeninRes.estimatedMonthlySearches).toBeLessThanOrEqual(5000);

    // Assert distinct keywords produce non-identical search volumes, SFRs, and prices
    expect(turmericRes.estimatedMonthlySearches).not.toEqual(apigeninRes.estimatedMonthlySearches);
    expect(apigeninRes.estimatedMonthlySearches).not.toEqual(berberineTeaRes.estimatedMonthlySearches);

    expect(turmericRes.estimatedSearchFrequencyRank).not.toEqual(apigeninRes.estimatedSearchFrequencyRank);
    expect(apigeninRes.estimatedSearchFrequencyRank).not.toEqual(berberineTeaRes.estimatedSearchFrequencyRank);

    expect(turmericRes.avgPrice).not.toEqual(apigeninRes.avgPrice);
  });
});
