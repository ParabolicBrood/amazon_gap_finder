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

  it("clamps direct search volume for berberine powder into 7,000 – 12,000 / mo range", () => {
    const serpListings = getFallbackSerpListings("berberine powder");
    const result = analyzeBlueOceanKeyword("berberine powder", 0, 1, undefined, true, serpListings);

    expect(result.estimatedMonthlySearches).toBeGreaterThanOrEqual(7000);
    expect(result.estimatedMonthlySearches).toBeLessThanOrEqual(12000);
    expect(result.dataSourceBadge).toBe("[LIVE SERP VERIFIED]");
    expect(result.isLiveSerpVerified).toBe(true);
  });

  it("detects substitute spillover when substitute sales outnumber direct sales by > 5x", () => {
    const serpListings = getFallbackSerpListings("berberine powder");
    const result = analyzeBlueOceanKeyword("berberine powder", 0, 1, undefined, true, serpListings);

    expect(result.substituteSpillover).toBe(true);
    expect(result.substituteMonthlySales).toBeGreaterThan(5 * (result.directMonthlySales || 0));
  });

  it("returns explicit unavailable state when live scrape data is missing", () => {
    const longTailRes = calculateEstimatedSearchVolume("berberine powder for travel capsules kit", 1, 2, true);
    expect(longTailRes.estimatedVolume).toBe(0);
    expect(longTailRes.volumeRangeFormatted).toBe("[UNAVAILABLE]");
    expect(longTailRes.evidenceBasis).toContain("[UNAVAILABLE – LIVE SCRAPE FAILED]");
  });
});
