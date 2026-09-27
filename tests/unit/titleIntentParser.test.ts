import { describe, it, expect } from "vitest";
import { cleanAmazonTitle } from "../../src/services/blueOceanMethodEngine";
import {
  stemWord,
  tokenizeAndStem,
  classifyTitleMatchTier,
  classifyTitleMatch,
  calculateRelevancyGap,
  isRecognizedBigBrand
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
    expect(stemWord("powdered")).toBe("powder");
    expect(stemWord("packets")).toBe("packet");
    expect(stemWord("packs")).toBe("pack");
    expect(stemWord("teas")).toBe("tea");
    expect(stemWord("drops")).toBe("drop");
    expect(stemWord("shoes")).toBe("shoe");
    expect(stemWord("berries")).toBe("berry");
    expect(stemWord("gummies")).toBe("gummy");
    expect(stemWord("capsules")).toBe("capsule");
    expect(stemWord("running")).toBe("run");
    expect(stemWord("electrolytes")).toBe("electrolyte");

    expect(tokenizeAndStem("running shoes for men")).toEqual(["run", "shoe", "men"]);
    expect(tokenizeAndStem("electrolyte powders")).toEqual(["electrolyte", "powder"]);
  });

  describe("Multi-Tier Linguistic Stemming & Token Matching Hierarchy", () => {
    it("classifies Tier 1 (Exact Phrase Match): unbroken sequence of query tokens in title", () => {
      const title = "PeakForm Carnivore Electrolytes Unflavored Powder 30 Servings";
      const keyword = "carnivore electrolytes";

      const res = classifyTitleMatchTier(title, keyword);
      expect(res.tier).toBe(1);
      expect(res.matchType).toBe("Exact Phrase Match");
      expect(res.isMatch).toBe(true);
      expect(res.matchWeight).toBe(1.0);
    });

    it("classifies Tier 2 (Broad Token-Set Match): ALL core query tokens appear anywhere in title", () => {
      // Reordered words & inflections: "instant powder milk" vs "Instant Whole Milk Powder"
      const title1 = "Instant Whole Milk Powder";
      const keyword1 = "instant powder milk";
      const res1 = classifyTitleMatchTier(title1, keyword1);
      expect(res1.tier).toBe(2);
      expect(res1.matchType).toBe("Broad Token-Set Match");
      expect(res1.isMatch).toBe(true);
      expect(res1.matchWeight).toBe(0.5);

      // Suffixes and order: "gluta tea loose leaf" vs "L-Glutathione Loose Leaf Herbal Tea"
      const title2 = "L-Glutathione Loose Leaf Herbal Tea";
      const keyword2 = "gluta tea loose leaf";
      const res2 = classifyTitleMatchTier(title2, keyword2);
      expect(res2.tier).toBe(2);
      expect(res2.matchType).toBe("Broad Token-Set Match");
      expect(res2.isMatch).toBe(true);
      expect(res2.matchWeight).toBe(0.5);

      // Token order & conjunctions: "carnivore electrolytes" query vs "Electrolytes for Carnivore Diet"
      const title3 = "Electrolytes for Carnivore Diet - Zero Sugar Hydration";
      const keyword3 = "carnivore electrolytes";
      const res3 = classifyTitleMatchTier(title3, keyword3);
      expect(res3.tier).toBe(2);
      expect(res3.matchType).toBe("Broad Token-Set Match");
      expect(res3.isMatch).toBe(true);
      expect(res3.matchWeight).toBe(0.5);
    });

    it("classifies Tier 3 (Partial / Core Noun Match): core root noun present, modifier missing", () => {
      const keyword = "pure powdered honey";
      const title = "Organic Honey Powdered Sweetener";
      const res = classifyTitleMatchTier(title, keyword);

      // Core nouns "honey" and "powder" present, but "pure" is missing -> Tier 3 (Weight 0.0)
      expect(res.tier).toBe(3);
      expect(res.matchType).toBe("Partial / Core Noun Match");
      expect(res.isMatch).toBe(false);
      expect(res.matchWeight).toBe(0.0);
      expect(res.matchedStems).toContain("honey");
      expect(res.matchedStems).toContain("powder");
      expect(res.missingStems).toContain("pure");
    });

    it("classifies Tier 4 (True Missing Gap): core query noun or format completely absent", () => {
      const keyword = "carnivore electrolytes";

      // Completely absent core noun and qualifier -> Tier 4 True Missing Gap
      const titleNoMatch = "Generic Liquid Creamer Vanilla Coffee Syrup";
      const resNoMatch = classifyTitleMatchTier(titleNoMatch, keyword);
      expect(resNoMatch.tier).toBe(4);
      expect(resNoMatch.matchType).toBe("True Missing Gap");
      expect(resNoMatch.isMatch).toBe(false);
      expect(resNoMatch.matchWeight).toBe(0.0);
    });
  });

  describe("Strict Relevancy Gap Formula Certification", () => {
    it("calculates weighted Relevancy Coverage % and True Relevancy Gap % accurately", () => {
      const keyword = "carnivore electrolytes";
      const competitors = [
        { title: "PeakForm Carnivore Electrolytes Unflavored", sponsored: false }, // Tier 1 (1.0)
        { title: "Electrolytes for Carnivore Diet", sponsored: false },           // Tier 2 (0.5)
        { title: "Generic Electrolyte Hydration Sticks", sponsored: false },     // Tier 3 (0.0)
        { title: "Daily Hydration Electrolyte Drink Mix", sponsored: false },     // Tier 3 (0.0)
        { title: "Organic Coffee Beans Whole Roast", sponsored: false },          // Tier 4 (0.0)
      ];

      // Sum of weights = 1.0 + 0.5 + 0.0 + 0.0 + 0.0 = 1.5
      // Coverage % = (1.5 / 5) * 100 = 30%
      // True Relevancy Gap % = 100% - 30% = 70%
      const res = calculateRelevancyGap(competitors, keyword);
      expect(res.organicSampled).toBe(5);
      expect(res.organicTier1Count).toBe(1);
      expect(res.organicTier2Count).toBe(1);
      expect(res.organicTier3Count).toBe(2);
      expect(res.organicTier4Count).toBe(1);
      expect(res.relevancyCoveragePercent).toBe(30);
      expect(res.relevancyGapPercent).toBe(70);
    });

    it("tracks sponsored listings separately to prevent organic title density distortion", () => {
      const keyword = "carnivore electrolytes";
      const competitors = [
        // Organic competitors (4 sampled)
        { title: "PeakForm Carnivore Electrolytes Powder", sponsored: false }, // Tier 1 (1.0)
        { title: "Electrolytes for Carnivore Diet", sponsored: false },       // Tier 2 (0.5)
        { title: "Generic Electrolyte Hydration Drink", sponsored: false },   // Tier 3 (0.0)
        { title: "Organic Green Superfood", sponsored: false },               // Tier 4 (0.0)

        // Sponsored listings (2 sampled, both missing exact keyword)
        { title: "Sponsored Superfood Green Blend", sponsored: true },        // Tier 4
        { title: "Sponsored Multivitamin Gummies", sponsored: true }         // Tier 4
      ];

      const res = calculateRelevancyGap(competitors, keyword);

      expect(res.totalSampled).toBe(6);
      expect(res.organicSampled).toBe(4);
      expect(res.sponsoredSampled).toBe(2);

      // Organic coverage = (1.0 + 0.5 + 0.0 + 0.0) / 4 = 1.5 / 4 = 37.5% -> 38%
      // Organic True Relevancy Gap = 100% - 38% = 62%
      expect(res.relevancyCoveragePercent).toBe(38);
      expect(res.relevancyGapPercent).toBe(62);

      // Sponsored tracked separately: 0 coverage out of 2 = 100% gap
      expect(res.sponsoredTier4Count).toBe(2);
      expect(res.sponsoredGapPercent).toBe(100);
    });
  });

  describe("isRecognizedBigBrand predicate and caching engine", () => {
    it("returns false for falsy or empty input strings", () => {
      expect(isRecognizedBigBrand("")).toBe(false);
      expect(isRecognizedBigBrand(null as unknown as string)).toBe(false);
      expect(isRecognizedBigBrand(undefined as unknown as string)).toBe(false);
    });

    it("recognizes exact brand matches regardless of casing or apostrophe variations", () => {
      expect(isRecognizedBigBrand("gatorade")).toBe(true);
      expect(isRecognizedBigBrand("GATORADE")).toBe(true);
      expect(isRecognizedBigBrand("Gatorade")).toBe(true);
      expect(isRecognizedBigBrand("welch's")).toBe(true);
      expect(isRecognizedBigBrand("welch’s")).toBe(true);
      expect(isRecognizedBigBrand("welchs")).toBe(true);
      expect(isRecognizedBigBrand("dr berg")).toBe(true);
      expect(isRecognizedBigBrand("dr. berg")).toBe(true);
      expect(isRecognizedBigBrand("dr bergs")).toBe(true);
      expect(isRecognizedBigBrand("dr. berg's")).toBe(true);
      expect(isRecognizedBigBrand("juliet has a gun")).toBe(true);
    });

    it("identifies big brands embedded at prefix, middle, or suffix positions in phrases", () => {
      // Prefix
      expect(isRecognizedBigBrand("gatorade zero sugar powder")).toBe(true);
      expect(isRecognizedBigBrand("celsius energy drink powder")).toBe(true);

      // Middle
      expect(isRecognizedBigBrand("electrolyte gatorade drink mix")).toBe(true);
      expect(isRecognizedBigBrand("herbal liquid iv powder")).toBe(true);

      // Suffix
      expect(isRecognizedBigBrand("hydration drink mix propel")).toBe(true);
      expect(isRecognizedBigBrand("electrolyte powder lmnt")).toBe(true);
    });

    it("returns false for non-brand generic ecommerce phrases and partial token matches", () => {
      expect(isRecognizedBigBrand("organic electrolyte powder")).toBe(false);
      expect(isRecognizedBigBrand("unflavored hydration drink mix")).toBe(false);
      expect(isRecognizedBigBrand("gator")).toBe(false); // partial substring match of "gatorade" without word boundary
      expect(isRecognizedBigBrand("liquid hydration")).toBe(false); // "liquid" alone is not "liquid iv"
      expect(isRecognizedBigBrand("degree centigrade")).toBe(false);
      expect(isRecognizedBigBrand("pure powdered honey")).toBe(false);
    });

    it("uses memoized lookup cache for repeated evaluations", () => {
      const phrase = "gatorade zero sugar drink mix";

      // First call computes and caches result
      const firstCall = isRecognizedBigBrand(phrase);
      expect(firstCall).toBe(true);

      // Subsequent call retrieves from memoization cache
      const secondCall = isRecognizedBigBrand(phrase);
      expect(secondCall).toBe(true);

      const nonBrandPhrase = "herbal green tea extract powder";
      expect(isRecognizedBigBrand(nonBrandPhrase)).toBe(false);
      expect(isRecognizedBigBrand(nonBrandPhrase)).toBe(false);
    });

    it("handles cache eviction when cache capacity exceeds 2000 entries", () => {
      // Seed cache with >2000 unique test keys to trigger eviction branch
      for (let i = 0; i < 2050; i++) {
        isRecognizedBigBrand(`unique test query phrase index ${i}`);
      }

      // Ensure cache eviction logic executed gracefully without error
      expect(isRecognizedBigBrand("gatorade")).toBe(true);
      expect(isRecognizedBigBrand("generic non brand query")).toBe(false);
    });
  });
});
