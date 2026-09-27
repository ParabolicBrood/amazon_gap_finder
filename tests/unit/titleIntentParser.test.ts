import { describe, it, expect } from "vitest";
import { cleanAmazonTitle } from "../../src/services/blueOceanMethodEngine";
import {
  decodeHtmlEntities,
  stemWord,
  tokenizeAndStem,
  classifyTitleMatchTier,
  classifyTitleMatch,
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

  describe("decodeHtmlEntities", () => {
    it("returns empty string when given falsy input", () => {
      expect(decodeHtmlEntities("")).toBe("");
      expect(decodeHtmlEntities(null as unknown as string)).toBe("");
      expect(decodeHtmlEntities(undefined as unknown as string)).toBe("");
    });

    it("returns plain string unchanged when no ampersand is present", () => {
      const plainTitle = "NutraPure Electrolyte Powder Unflavored 30 Servings";
      expect(decodeHtmlEntities(plainTitle)).toBe(plainTitle);
    });

    it("decodes mapped HTML entities correctly", () => {
      expect(decodeHtmlEntities("Salt &amp; Vinegar Powder")).toBe("Salt & Vinegar Powder");
      expect(decodeHtmlEntities('Brand &quot;Premium&quot; Coffee')).toBe('Brand "Premium" Coffee');
      expect(decodeHtmlEntities("Mother&#39;s Select Electrolytes")).toBe("Mother's Select Electrolytes");
      expect(decodeHtmlEntities("Dr. Berg&apos;s Electrolyte Powder")).toBe("Dr. Berg's Electrolyte Powder");
      expect(decodeHtmlEntities("Hydration&nbsp;Sticks")).toBe("Hydration Sticks");
      expect(decodeHtmlEntities("Runner&#x27;s High Gel")).toBe("Runner's High Gel");
      expect(decodeHtmlEntities("Pack 1&#x2f;2 Ratio")).toBe("Pack 1/2 Ratio");
      expect(decodeHtmlEntities("Energy &ndash; Berry Flavor")).toBe("Energy - Berry Flavor");
      expect(decodeHtmlEntities("Ultimate &mdash; Hydration")).toBe("Ultimate - Hydration");
      expect(decodeHtmlEntities("HydraPlus&reg; Powder")).toBe("HydraPlus Powder");
      expect(decodeHtmlEntities("ElectroBoost&trade; Sticks")).toBe("ElectroBoost Sticks");
      expect(decodeHtmlEntities("OrganicBlend&copy; 2026")).toBe("OrganicBlend 2026");
    });

    it("decodes entities in a case-insensitive manner", () => {
      expect(decodeHtmlEntities("Salt &AMP; Vinegar")).toBe("Salt & Vinegar");
      expect(decodeHtmlEntities('Brand &QUOT;Elite&QUOT;')).toBe('Brand "Elite"');
      expect(decodeHtmlEntities("Runner&#X27;s Choice")).toBe("Runner's Choice");
      expect(decodeHtmlEntities("ElectroPlus&REG; Powder")).toBe("ElectroPlus Powder");
      expect(decodeHtmlEntities("HydroFuel&TRADE;")).toBe("HydroFuel");
    });

    it("decodes multiple entities within a complex scraped Amazon title string", () => {
      const rawTitle = "HydraMax&reg; &quot;Ultra&quot; Electrolytes &amp; Minerals &ndash; Dr. Berg&#39;s Formula &#x2f; Pack of 2";
      const expected = 'HydraMax "Ultra" Electrolytes & Minerals - Dr. Berg\'s Formula / Pack of 2';
      expect(decodeHtmlEntities(rawTitle)).toBe(expected);
    });

    it("preserves unmapped entities or plain ampersands", () => {
      expect(decodeHtmlEntities("Rock & Roll Hydration")).toBe("Rock & Roll Hydration");
      expect(decodeHtmlEntities("Test &unknown; Entity")).toBe("Test &unknown; Entity");
      expect(decodeHtmlEntities("Code &#1234; Entity")).toBe("Code &#1234; Entity");
    });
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
});
