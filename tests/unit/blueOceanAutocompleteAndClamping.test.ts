import { describe, it, expect } from "vitest";
import {
  getOfflineAutocompleteSuggestions,
  analyzeBlueOceanKeyword,
  calculateEstimatedSearchVolume
} from "../../src/services/blueOceanMethodEngine";
import { getFallbackSerpListings } from "../../src/services/clientLiveScraper";

describe("Blue Ocean Verified Autocomplete & Demand Clamping", () => {
  it("strictly disables synthetic permutation generation in offline fallback", () => {
    const suggestions = getOfflineAutocompleteSuggestions("berberine powder");
    expect(suggestions).toEqual([]);
  });

  it("returns [AUTOCOMPLETE SUGGESTION] when live SERP is un-scraped and unavailable", () => {
    const result = analyzeBlueOceanKeyword("berberine powder", 0, 1, undefined, true);

    expect(result.estimatedMonthlySearches).toBeGreaterThan(0);
    expect(result.dataSourceBadge).toBe("[AUTOCOMPLETE SUGGESTION]");
    expect(result.isLiveSerpVerified).toBe(false);
  });

  it("detects substitute spillover on live SERP listings with >5x substitute sales", () => {
    const mockListings = [
      { asin: "B001", title: "BulkSupplements Pure Berberine Powder 100g", price: 28.99, rating: 4.5, reviewCount: 850, boughtPastMonth: 100, isSponsored: false, badges: [] },
      { asin: "B002", title: "Berberine Capsules 1200mg", price: 24.95, rating: 4.6, reviewCount: 4200, boughtPastMonth: 5000, isSponsored: false, badges: [] }
    ];
    const result = analyzeBlueOceanKeyword("berberine powder", 0, 1, undefined, true, mockListings);

    expect(result.substituteSpillover).toBe(true);
    expect(result.substituteMonthlySales).toBeGreaterThan(5 * (result.directMonthlySales || 0));
  });

  it("clamps deep long-tail autocomplete estimates to low volume brackets (< 250 / mo or 250 – 600 / mo)", () => {
    const longTailRes = calculateEstimatedSearchVolume("berberine powder for travel capsules kit", 1, 2, true);
    expect(longTailRes.estimatedVolume).toBeLessThanOrEqual(250);
    expect(longTailRes.volumeRangeFormatted).toBe("< 250 / mo");
    expect(longTailRes.evidenceConfidence).toBe("Estimated Long-Tail");

    const midTailRes = calculateEstimatedSearchVolume("berberine tea bags", 1, 1, true);
    expect(midTailRes.estimatedVolume).toBeLessThanOrEqual(2500);
    expect(midTailRes.volumeRangeFormatted).toMatch(/\d+.*–.*\d+.*\/ mo/);
  });
});
