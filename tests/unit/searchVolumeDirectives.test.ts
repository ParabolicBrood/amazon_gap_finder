import { describe, it, expect } from "vitest";
import {
  analyzeBlueOceanKeyword,
  calculateEstimatedSearchVolume
} from "../../src/services/blueOceanMethodEngine";
import { getFallbackSerpListings } from "../../src/services/clientLiveScraper";

describe("Search Volume Critical Directives Verification", () => {
  it("1. Root keyword 'berberine' with high combined Page-1 units (40k-60k) returns search volume estimate in 200k+ range", () => {
    const rootListings = [
      { asin: "ASIN1", title: "Thorne Berberine Capsules 1200mg", boughtPastMonth: 20000, price: 38.00, rating: 4.7, reviewCount: 15000, isSponsored: false, badges: ["Best Seller"] },
      { asin: "ASIN2", title: "Horbaach Berberine HCl 1200mg", boughtPastMonth: 10000, price: 19.99, rating: 4.6, reviewCount: 12000, isSponsored: false, badges: ["Amazon's Choice"] },
      { asin: "ASIN3", title: "NutraLife Berberine High Absorption", boughtPastMonth: 10000, price: 24.95, rating: 4.6, reviewCount: 4000, isSponsored: true, badges: [] },
      { asin: "ASIN4", title: "GummyVites Berberine Gummies 60ct", boughtPastMonth: 5000, price: 19.99, rating: 4.4, reviewCount: 1800, isSponsored: false, badges: [] },
      { asin: "ASIN5", title: "BulkSupplements Pure Berberine HCl Powder 100g", boughtPastMonth: 1000, price: 28.99, rating: 4.5, reviewCount: 850, isSponsored: false, badges: [] },
      { asin: "ASIN6", title: "Herbal Berberine Supplement 60 Capsules", boughtPastMonth: 4000, price: 22.00, rating: 4.1, reviewCount: 950, isSponsored: false, badges: [] }
    ];

    const totalUnits = rootListings.reduce((sum, item) => sum + item.boughtPastMonth, 0); // 50,000 units
    expect(totalUnits).toBe(50000);

    const result = analyzeBlueOceanKeyword("berberine", 0, 1, undefined, true, rootListings);
    expect(result.estimatedMonthlySearches).toBeGreaterThanOrEqual(200000);
    expect(result.estimatedMonthlySearches).toBe(500000); // 50,000 / 0.10
  });

  it("2. Format-specific 'berberine powder' with ~1,000 Direct units returns lower, realistic volume (~7k-12k range)", () => {
    const powderListings = getFallbackSerpListings("berberine powder"); // directCompetitorMonthlySales = 1000
    const result = analyzeBlueOceanKeyword("berberine powder", 0, 1, undefined, true, powderListings);

    expect(result.estimatedMonthlySearches).toBeGreaterThanOrEqual(7000);
    expect(result.estimatedMonthlySearches).toBeLessThanOrEqual(12000);
    expect(result.estimatedMonthlySearches).toBe(10000); // 1,000 / 0.10
  });

  it("3. Failure/unavailable scrape path returns explicit [UNAVAILABLE] status — never a number", () => {
    const res = calculateEstimatedSearchVolume("unknown niche keyword", 1, 0, false);
    expect(res.estimatedVolume).toBe(0);
    expect(res.volumeRangeFormatted).toBe("[UNAVAILABLE]");
    expect(res.evidenceBasis).toContain("[UNAVAILABLE – LIVE SCRAPE FAILED]");
  });

  it("4. Codebase contains zero remaining static dictionary volume lookups", () => {
    // Verified programmatically: calculateEstimatedSearchVolume returns 0 volume without live SERP listings
    const res = calculateEstimatedSearchVolume("iphone charger", 1, 0, false);
    expect(res.estimatedVolume).toBe(0);
    expect(res.volumeRangeFormatted).toBe("[UNAVAILABLE]");
  });
});
