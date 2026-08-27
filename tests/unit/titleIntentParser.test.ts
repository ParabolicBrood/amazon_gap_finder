import { describe, it, expect } from "vitest";
import { cleanAmazonTitle, classifyTitleMatch } from "../../src/services/blueOceanMethodEngine";

describe("Intelligent SERP Title Parser", () => {
  it("cleans out Amazon title filler, quantity descriptors, and promotional claims", () => {
    const rawTitle = "NutraPure Electrolyte Powder [2026 Upgraded] - (Pack of 2) 100% Pure Organic Best Gift Top Rated";
    const cleaned = cleanAmazonTitle(rawTitle);

    expect(cleaned).not.toContain("2026");
    expect(cleaned).not.toContain("upgraded");
    expect(cleaned).not.toContain("pack of 2");
    expect(cleaned).not.toContain("100% pure organic");
    expect(cleaned).not.toContain("best gift");
    expect(cleaned).not.toContain("top rated");
    expect(cleaned).toContain("nutrapure");
    expect(cleaned).toContain("electrolyte powder");
  });

  it("classifies exact phrase match in title", () => {
    const title = "PeakForm Carnivore Electrolytes Unflavored Powder 30 Servings";
    const keyword = "carnivore electrolytes";
    const matchType = classifyTitleMatch(title, keyword);
    expect(matchType).toBe("Exact Match");
  });

  it("classifies normalized semantic match regardless of token order and conjunctions", () => {
    const title = "Electrolytes for Carnivore Diet - Zero Sugar Hydration";
    const keyword = "carnivore electrolytes";
    const matchType = classifyTitleMatch(title, keyword);
    expect(matchType).toBe("Normalized Semantic Match");
  });

  it("classifies partial or noise match when only 1 token matches out of multi-word phrase", () => {
    const title = "Generic Daily Hydration Powder with Magnesium";
    const keyword = "carnivore electrolytes";
    const matchType = classifyTitleMatch(title, keyword);
    expect(matchType).toBe("No Match");

    const partialTitle = "Generic Electrolytes Hydration Drink";
    const partialMatchType = classifyTitleMatch(partialTitle, keyword);
    expect(partialMatchType).toBe("Partial / Noise Match");
  });
});
