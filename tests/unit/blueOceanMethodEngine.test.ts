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

  it("ensures zero static dictionary lookups remain in calculation", () => {
    // Any novel query should rely on SERP or autocomplete long-tail logic, not static maps
    const res1 = calculateEstimatedSearchVolume("iphone charger", 1, 0, true);
    // Un-scraped long-tail default heuristic volume without MEGA_KEYWORDS hardcode
    expect(res1.estimatedVolume).toBeLessThan(5000);

    const res2 = calculateEstimatedSearchVolume("berberine tea", 1, 0, true);
    expect(res2.estimatedVolume).toBeLessThan(5000);
  });

  describe("Dynamic Keyword Metric Variation (Eliminate Cloned Data)", () => {
    it("produces distinct non-identical search volumes, SFRs, and prices across different keywords", () => {
      const mockListings1: ScrapedListing[] = [{ asin: "B001", title: "Turmeric Powder 500g", price: 18.99, rating: 4.5, reviewCount: 1200, boughtPastMonth: 1000, isSponsored: false, badges: [] }];
      const mockListings2: ScrapedListing[] = [{ asin: "B002", title: "Berberine Tea Bags 30ct", price: 22.50, rating: 4.4, reviewCount: 500, boughtPastMonth: 400, isSponsored: false, badges: [] }];
      const mockListings3: ScrapedListing[] = [{ asin: "B003", title: "Apigenin Powder 50g", price: 29.99, rating: 4.6, reviewCount: 300, boughtPastMonth: 250, isSponsored: false, badges: [] }];
      const mockListings4: ScrapedListing[] = [{ asin: "B004", title: "58mm Espresso Puck Screen 1.7mm", price: 14.95, rating: 4.8, reviewCount: 2200, boughtPastMonth: 1800, isSponsored: false, badges: [] }];

      const resTurmeric = analyzeBlueOceanKeyword("turmeric", 0, 1, undefined, false, mockListings1);
      const resBerberineTea = analyzeBlueOceanKeyword("berberine tea", 0, 1, undefined, false, mockListings2);
      const resApigeninPowder = analyzeBlueOceanKeyword("apigenin powder", 0, 1, undefined, false, mockListings3);
      const resPuckScreen = analyzeBlueOceanKeyword("puck screen", 0, 1, undefined, false, mockListings4);

      // Assert high demand root ("turmeric") yields higher volume tier (5k–40k/mo)
      expect(resTurmeric.estimatedMonthlySearches).toBeGreaterThanOrEqual(5000);

      // Assert distinct search volumes
      const volumes = [
        resTurmeric.estimatedMonthlySearches,
        resBerberineTea.estimatedMonthlySearches,
        resApigeninPowder.estimatedMonthlySearches,
        resPuckScreen.estimatedMonthlySearches
      ];
      const uniqueVolumes = new Set(volumes);
      expect(uniqueVolumes.size).toBe(volumes.length);

      // Assert distinct SFRs
      const sfrs = [
        resTurmeric.estimatedSearchFrequencyRank,
        resBerberineTea.estimatedSearchFrequencyRank,
        resApigeninPowder.estimatedSearchFrequencyRank,
        resPuckScreen.estimatedSearchFrequencyRank
      ];
      const uniqueSfrs = new Set(sfrs);
      expect(uniqueSfrs.size).toBe(sfrs.length);

      // Assert distinct prices and none equal cloned float $34.27
      const prices = [
        resTurmeric.avgPrice,
        resBerberineTea.avgPrice,
        resApigeninPowder.avgPrice,
        resPuckScreen.avgPrice
      ];
      const uniquePrices = new Set(prices);
      expect(uniquePrices.size).toBe(prices.length);

      for (const p of prices) {
        expect(p).not.toBe(34.27);
      }
    });
  });
});
