import { describe, it, expect } from "vitest";
import { calculateEstimatedSearchVolume } from "../../src/services/blueOceanMethodEngine";

import { analyzeBlueOceanKeyword } from "../../src/services/blueOceanMethodEngine";
import { ScrapedListing } from "../../src/services/clientLiveScraper";

describe("Search Volume Calibration (Helium 10 & ABA Benchmarks)", () => {
  it("calibrates broad root keywords using Page 1 purchase aggregation divided by 0.12 (50k-300k+ searches/mo)", () => {
    const mockListings: ScrapedListing[] = [
      { asin: "B001", title: "Glutathione 500mg Capsules", price: 29.99, rating: 4.5, reviewCount: 5000, boughtPastMonth: 15000, isSponsored: false, badges: [] },
      { asin: "B002", title: "Pure Glutathione Powder 250g", price: 34.99, rating: 4.6, reviewCount: 3000, boughtPastMonth: 10000, isSponsored: false, badges: [] },
      { asin: "B003", title: "Glutathione Liposomal Drops 60ml", price: 24.99, rating: 4.4, reviewCount: 1200, boughtPastMonth: 5000, isSponsored: false, badges: [] },
    ];

    const analysis = analyzeBlueOceanKeyword("glutathione", 0, 1, undefined, true, mockListings);
    // Total Page 1 units = 15,000 + 10,000 + 5,000 = 30,000 -> 30,000 / 0.12 = 250,000
    expect(analysis.estimatedMonthlySearches).toBe(250000);
    expect(analysis.estimatedMonthlySearches).toBeGreaterThanOrEqual(50000);
    expect(analysis.isLiveSerpVerified).toBe(true);
  });

  it("calibrates format-specific queries using Group A direct format units divided by 0.10 and computes spillover", () => {
    const mockListings: ScrapedListing[] = [
      { asin: "B010", title: "Gluta Tea Organic Detox Stick Packs", price: 22.99, rating: 4.3, reviewCount: 450, boughtPastMonth: 1000, isSponsored: false, badges: [] },
      { asin: "B011", title: "Standard Glutathione Capsules 500mg", price: 29.99, rating: 4.6, reviewCount: 8000, boughtPastMonth: 10000, isSponsored: false, badges: [] }
    ];

    const analysis = analyzeBlueOceanKeyword("gluta tea stick packs", 0, 1, undefined, true, mockListings);
    // Group A direct sales = 1000 -> 1000 / 0.10 = 10,000
    expect(analysis.estimatedMonthlySearches).toBe(10000);
    expect(analysis.substituteSpillover).toBe(true);
  });

  it("calibrates keyword volume with log-power long-tail model and evidence badge", () => {
    const res = calculateEstimatedSearchVolume("iphone charger", 1, 0, true);
    expect(res.estimatedVolume).toBeGreaterThan(0);
    expect(res.calibrationBadge).toBe("Helium 10 / ABA Benchmark Calibrated");
  });

  it("calibrates mid-tail query volume using Log-Power formula", () => {
    const res = calculateEstimatedSearchVolume("carnivore electrolytes", 1, 0, true);
    expect(res.estimatedVolume).toBeGreaterThan(0);
    expect(res.volumeRangeFormatted).toMatch(/\d+.*–.*\d+.*\/ mo/);
    expect(res.calibrationBadge).toBe("Helium 10 / ABA Benchmark Calibrated");
  });

  it("formats volume ranges cleanly e.g. '18,000 – 24,000 / mo'", () => {
    const res = calculateEstimatedSearchVolume("apigenin powder", 1, 0, true);
    expect(res.volumeRangeFormatted).toContain("–");
    expect(res.volumeRangeFormatted).toContain("/ mo");
  });

  it("returns 0 volume for invalid gibberish keyword", () => {
    const res = calculateEstimatedSearchVolume("asdfghjklqwerty", 1, 0, false);
    expect(res.estimatedVolume).toBe(0);
    expect(res.sfrTier).toContain("Unindexed");
  });
});
