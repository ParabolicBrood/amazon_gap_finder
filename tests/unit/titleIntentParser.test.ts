import { describe, it, expect } from "vitest";
import { cleanAmazonTitle } from "../../src/services/blueOceanMethodEngine";
import {
  stemWord,
  tokenizeAndStem,
  classifyTitleMatchTier,
  classifyTitleMatch,
  calculateRelevancyGap,
  canonicalizeFormatFirstPhrase,
  isFormatFirstPhrase,
  isRawInvertedPhrase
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

  describe("Format-First Token Detection & Natural Order Canonicalization Engine", () => {
    it("canonicalizes format-first inverted phrases to natural [ingredient] + [format] order", () => {
      expect(canonicalizeFormatFirstPhrase("powder xylitol")).toBe("xylitol powder");
      expect(canonicalizeFormatFirstPhrase("powdered quercetin")).toBe("quercetin powder");
      expect(canonicalizeFormatFirstPhrase("powder yogurt starter")).toBe("yogurt starter powder");
      expect(canonicalizeFormatFirstPhrase("drops liquid vitamin d3")).toBe("liquid vitamin d3 drop");
      expect(canonicalizeFormatFirstPhrase("tea green loose leaf")).toBe("green loose leaf tea");
    });

    it("preserves canonical phrases in natural order", () => {
      expect(canonicalizeFormatFirstPhrase("glycine pure powder")).toBe("glycine pure powder");
      expect(canonicalizeFormatFirstPhrase("nmn pure powder")).toBe("nmn pure powder");
      expect(canonicalizeFormatFirstPhrase("xylitol powder")).toBe("xylitol powder");
      expect(canonicalizeFormatFirstPhrase("quercetin powder")).toBe("quercetin powder");
    });

    it("correctly flags format-first inverted phrases with isFormatFirstPhrase and isRawInvertedPhrase", () => {
      expect(isFormatFirstPhrase("powder xylitol")).toBe(true);
      expect(isFormatFirstPhrase("powdered quercetin")).toBe(true);
      expect(isFormatFirstPhrase("powder yogurt starter")).toBe(true);
      expect(isRawInvertedPhrase("powder xylitol")).toBe(true);

      expect(isFormatFirstPhrase("glycine pure powder")).toBe(false);
      expect(isFormatFirstPhrase("nmn pure powder")).toBe(false);
      expect(isFormatFirstPhrase("xylitol powder")).toBe(false);
    });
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
      expect(res1.matchWeight).toBe(0.85);

      // Suffixes and order: "gluta tea loose leaf" vs "L-Glutathione Loose Leaf Herbal Tea"
      const title2 = "L-Glutathione Loose Leaf Herbal Tea";
      const keyword2 = "gluta tea loose leaf";
      const res2 = classifyTitleMatchTier(title2, keyword2);
      expect(res2.tier).toBe(2);
      expect(res2.matchType).toBe("Broad Token-Set Match");
      expect(res2.isMatch).toBe(true);

      // Token order & conjunctions: "carnivore electrolytes" query vs "Electrolytes for Carnivore Diet"
      const title3 = "Electrolytes for Carnivore Diet - Zero Sugar Hydration";
      const keyword3 = "carnivore electrolytes";
      const res3 = classifyTitleMatchTier(title3, keyword3);
      expect(res3.tier).toBe(2);
      expect(res3.matchType).toBe("Broad Token-Set Match");
      expect(res3.isMatch).toBe(true);
    });

    it("classifies Tier 3 (Partial / Core Noun Match): core root noun present, modifier missing", () => {
      const keyword = "pure powdered honey";
      const title = "Organic Honey Powdered Sweetener";
      const res = classifyTitleMatchTier(title, keyword);

      // Core nouns "honey" and "powder" present, but "pure" is missing -> Tier 3
      expect(res.tier).toBe(3);
      expect(res.matchType).toBe("Partial / Core Noun Match");
      expect(res.isMatch).toBe(false);
      expect(res.matchWeight).toBe(0.4);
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
        { title: "Electrolytes for Carnivore Diet", sponsored: false },           // Tier 2 (0.85)
        { title: "Generic Electrolyte Hydration Sticks", sponsored: false },     // Tier 3 (0.4)
        { title: "Daily Hydration Electrolyte Drink Mix", sponsored: false },     // Tier 3 (0.4)
        { title: "Organic Coffee Beans Whole Roast", sponsored: false },          // Tier 4 (0.0)
      ];

      // Sum of weights = 1.0 + 0.85 + 0.4 + 0.4 + 0.0 = 2.65
      // Coverage % = (2.65 / 5) * 100 = 53%
      // True Relevancy Gap % = 100% - 53% = 47%
      const res = calculateRelevancyGap(competitors, keyword);
      expect(res.organicSampled).toBe(5);
      expect(res.organicTier1Count).toBe(1);
      expect(res.organicTier2Count).toBe(1);
      expect(res.organicTier3Count).toBe(2);
      expect(res.organicTier4Count).toBe(1);
      expect(res.relevancyCoveragePercent).toBe(53);
      expect(res.relevancyGapPercent).toBe(47);
    });

    it("tracks sponsored listings separately to prevent organic title density distortion", () => {
      const keyword = "carnivore electrolytes";
      const competitors = [
        // Organic competitors (4 sampled)
        { title: "PeakForm Carnivore Electrolytes Powder", sponsored: false }, // Tier 1 (1.0)
        { title: "Electrolytes for Carnivore Diet", sponsored: false },       // Tier 2 (0.85)
        { title: "Generic Electrolyte Hydration Drink", sponsored: false },   // Tier 3 (0.4)
        { title: "Organic Green Superfood", sponsored: false },               // Tier 4 (0.0)

        // Sponsored listings (2 sampled, both missing exact keyword)
        { title: "Sponsored Superfood Green Blend", sponsored: true },        // Tier 4
        { title: "Sponsored Multivitamin Gummies", sponsored: true }         // Tier 4
      ];

      const res = calculateRelevancyGap(competitors, keyword);

      expect(res.totalSampled).toBe(6);
      expect(res.organicSampled).toBe(4);
      expect(res.sponsoredSampled).toBe(2);

      // Organic coverage = (1.0 + 0.85 + 0.4 + 0.0) / 4 = 2.25 / 4 = 56.25% -> 56%
      // Organic True Relevancy Gap = 100% - 56% = 44%
      expect(res.relevancyCoveragePercent).toBe(56);
      expect(res.relevancyGapPercent).toBe(44);

      // Sponsored tracked separately: 0 coverage out of 2 = 100% gap
      expect(res.sponsoredTier4Count).toBe(2);
      expect(res.sponsoredGapPercent).toBe(100);
    });
  });
});
