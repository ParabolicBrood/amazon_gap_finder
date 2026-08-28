import { describe, it, expect } from "vitest";
import { cleanAmazonTitle, classifyTitleMatch } from "../../src/services/blueOceanMethodEngine";
import {
  stemWord,
  tokenizeAndStem,
  classifyTitleMatchTier,
  calculateRelevancyGap
} from "../../src/services/titleIntentParser";

describe("Intelligent SERP Title Parser & NLP Engine", () => {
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

  it("handles stemming of plurals, verb forms, and inflections with stemWord and tokenizeAndStem", () => {
    expect(stemWord("powders")).toBe("powder");
    expect(stemWord("shoes")).toBe("shoe");
    expect(stemWord("berries")).toBe("berry");
    expect(stemWord("gummies")).toBe("gummy");
    expect(stemWord("capsules")).toBe("capsule");
    expect(stemWord("running")).toBe("run");
    expect(stemWord("electrolytes")).toBe("electrolyte");

    expect(tokenizeAndStem("running shoes for men")).toEqual(["run", "shoe", "men"]);
    expect(tokenizeAndStem("electrolyte powders")).toEqual(["electrolyte", "powder"]);
  });

  describe("3-Tier Title Matching Hierarchy", () => {
    it("classifies Tier 1 (Exact Match): unbroken sequence of query tokens in title", () => {
      const title = "PeakForm Carnivore Electrolytes Unflavored Powder 30 Servings";
      const keyword = "carnivore electrolytes";

      const res = classifyTitleMatchTier(title, keyword);
      expect(res.tier).toBe(1);
      expect(res.matchType).toBe("Exact Match");
      expect(res.isMatch).toBe(true);

      expect(classifyTitleMatch(title, keyword)).toBe("Exact Match");
    });

    it("classifies Tier 2 (Normalized / Stemmed Match): root stems present regardless of inflections or word order", () => {
      // Inflection difference: "powders" vs "powder"
      const title1 = "Pure Hydration Electrolyte Powders 60 Sticks";
      const keyword1 = "electrolyte powder";
      const res1 = classifyTitleMatchTier(title1, keyword1);
      expect(res1.tier).toBe(1); // "electrolyte powders" stems to "electrolyte powder" which matches exact stemmed phrase
      expect(res1.isMatch).toBe(true);

      // Word order and inflection: "running shoes" query vs "run shoe" in title
      const title2 = "Lightweight Mens Run Shoe for Marathons";
      const keyword2 = "running shoes";
      const res2 = classifyTitleMatchTier(title2, keyword2);
      expect(res2.tier).toBe(2);
      expect(res2.matchType).toBe("Normalized Semantic Match");
      expect(res2.isMatch).toBe(true);

      // Token order & conjunctions: "carnivore electrolytes" query vs "Electrolytes for Carnivore Diet"
      const title3 = "Electrolytes for Carnivore Diet - Zero Sugar Hydration";
      const keyword3 = "carnivore electrolytes";
      const res3 = classifyTitleMatchTier(title3, keyword3);
      expect(res3.tier).toBe(2);
      expect(res3.matchType).toBe("Normalized Semantic Match");
      expect(res3.isMatch).toBe(true);
    });

    it("classifies Tier 3 (Missing Gap / Blue Ocean Void): core query noun or qualifier absent", () => {
      const keyword = "carnivore electrolytes";

      // Completely absent core noun and qualifier
      const titleNoMatch = "Generic Daily Hydration Powder with Magnesium";
      const resNoMatch = classifyTitleMatchTier(titleNoMatch, keyword);
      expect(resNoMatch.tier).toBe(3);
      expect(resNoMatch.matchType).toBe("No Match");
      expect(resNoMatch.isMatch).toBe(false);

      // Partial match (qualifier missing) -> Tier 3 Void
      const titlePartial = "Generic Electrolytes Hydration Drink";
      const resPartial = classifyTitleMatchTier(titlePartial, keyword);
      expect(resPartial.tier).toBe(3);
      expect(resPartial.matchType).toBe("Partial / Noise Match");
      expect(resPartial.isMatch).toBe(false);
    });
  });

  describe("Formula Certification & Sponsored Listing Separation", () => {
    it("certifies Relevancy Gap % formula: (Tier 3 Organic / Total Organic Sampled) * 100", () => {
      const keyword = "carnivore electrolytes";
      const competitors = [
        { title: "PeakForm Carnivore Electrolytes Unflavored", sponsored: false }, // Tier 1
        { title: "Electrolytes for Carnivore Diet", sponsored: false }, // Tier 2
        { title: "Generic Hydration Powder", sponsored: false }, // Tier 3 Missing Gap
        { title: "Daily Electrolyte Sticks", sponsored: false }, // Tier 3 Missing Gap
        { title: "Keto Drink Mix", sponsored: false }, // Tier 3 Missing Gap
      ];

      const res = calculateRelevancyGap(competitors, keyword);
      // 3 out of 5 organic competitors are Tier 3
      expect(res.organicSampled).toBe(5);
      expect(res.organicTier1Count).toBe(1);
      expect(res.organicTier2Count).toBe(1);
      expect(res.organicTier3Count).toBe(3);
      expect(res.relevancyGapPercent).toBe(60); // (3 / 5) * 100 = 60%
    });

    it("tracks sponsored listings separately to prevent organic title density distortion", () => {
      const keyword = "carnivore electrolytes";
      const competitors = [
        // Organic competitors (4 sampled)
        { title: "PeakForm Carnivore Electrolytes Powder", sponsored: false }, // Tier 1
        { title: "Electrolytes for Carnivore Diet", sponsored: false }, // Tier 2
        { title: "Generic Hydration Powder", sponsored: false }, // Tier 3
        { title: "Daily Hydration Drink", sponsored: false }, // Tier 3

        // Sponsored listings (2 sampled, both missing exact keyword)
        { title: "Sponsored Superfood Green Blend", sponsored: true }, // Tier 3 Sponsored
        { title: "Sponsored Multivitamin Gummies", sponsored: true }  // Tier 3 Sponsored
      ];

      const res = calculateRelevancyGap(competitors, keyword);

      expect(res.totalSampled).toBe(6);
      expect(res.organicSampled).toBe(4);
      expect(res.sponsoredSampled).toBe(2);

      // Organic calculation: 2 missing out of 4 organic competitors = 50%
      expect(res.organicTier3Count).toBe(2);
      expect(res.relevancyGapPercent).toBe(50);

      // Sponsored calculation tracked separately: 2 missing out of 2 sponsored = 100%
      expect(res.sponsoredTier3Count).toBe(2);
      expect(res.sponsoredGapPercent).toBe(100);
    });
  });
});
