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

  it("clamps direct search volume for berberine powder into 1,400 – 1,800 / mo range", () => {
    const serpListings = getFallbackSerpListings("berberine powder");
    const result = analyzeBlueOceanKeyword("berberine powder", 0, 1, undefined, true, serpListings);

    expect(result.estimatedMonthlySearches).toBeGreaterThanOrEqual(1400);
    expect(result.estimatedMonthlySearches).toBeLessThanOrEqual(1800);
    expect(result.dataSourceBadge).toBe("[LIVE SERP VERIFIED]");
    expect(result.isLiveSerpVerified).toBe(true);
  });

  it("detects substitute spillover when substitute sales outnumber direct sales by > 5x", () => {
    const serpListings = getFallbackSerpListings("berberine powder");
    const result = analyzeBlueOceanKeyword("berberine powder", 0, 1, undefined, true, serpListings);

    expect(result.substituteSpillover).toBe(true);
    expect(result.substituteMonthlySales).toBeGreaterThan(5 * (result.directMonthlySales || 0));
  });

  it("clamps deep long-tail autocomplete estimates to low volume brackets (< 250 / mo or 250 – 600 / mo)", () => {
    const longTailRes = calculateEstimatedSearchVolume("berberine powder for travel capsules kit", 1, 2, true);
    expect(longTailRes.estimatedVolume).toBeLessThanOrEqual(250);
    expect(longTailRes.volumeRangeFormatted).toBe("< 250 / mo");
    expect(longTailRes.evidenceConfidence).toBe("Estimated Long-Tail");

    const midTailRes = calculateEstimatedSearchVolume("berberine tea bags", 1, 1, true);
    expect(midTailRes.estimatedVolume).toBeLessThanOrEqual(600);
    expect(midTailRes.volumeRangeFormatted).toBe("250 – 600 / mo");
  });
});
