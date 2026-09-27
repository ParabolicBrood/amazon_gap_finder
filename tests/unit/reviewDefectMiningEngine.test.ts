import { describe, it, expect } from "vitest";
import {
  isIngestibleBlacklisted,
  classifyProductDomain,
  extractReviewSentimentClusters,
  generateReviewTeardownAnalysis,
  generateCategoryAwareAudit,
  INGESTIBLE_EXCLUSIONS,
  INGESTIBLE_BLACKLIST,
  CATEGORY_SEMANTIC_TOKENS
} from "../../src/services/reviewDefectMiningEngine";

describe("Review Defect Mining Engine Unit Tests", () => {
  describe("isIngestibleBlacklisted", () => {
    it("returns false for empty, falsy, or whitespace-only phrases", () => {
      expect(isIngestibleBlacklisted("")).toBe(false);
      expect(isIngestibleBlacklisted("   ")).toBe(false);
      // @ts-expect-error testing null input safety
      expect(isIngestibleBlacklisted(null)).toBe(false);
      // @ts-expect-error testing undefined input safety
      expect(isIngestibleBlacklisted(undefined)).toBe(false);
    });

    it("returns true for blacklisted exclusion keywords (apparel, cosmetics, hardware/cleaners)", () => {
      expect(isIngestibleBlacklisted("summer dress")).toBe(true);
      expect(isIngestibleBlacklisted("acrylic nail kit")).toBe(true);
      expect(isIngestibleBlacklisted("toilet bowl cleaner")).toBe(true);
      expect(isIngestibleBlacklisted("deodorant stick")).toBe(true);
      expect(isIngestibleBlacklisted("shampoo and conditioner")).toBe(true);
      expect(isIngestibleBlacklisted("keychain holder")).toBe(true);
    });

    it("returns false for valid ingestible powder and food phrases", () => {
      expect(isIngestibleBlacklisted("organic matcha green tea")).toBe(false);
      expect(isIngestibleBlacklisted("unflavored collagen peptides")).toBe(false);
      expect(isIngestibleBlacklisted("creatine monohydrate powder")).toBe(false);
      expect(isIngestibleBlacklisted("whey protein isolate")).toBe(false);
    });

    it("handles case-insensitivity and word boundaries correctly", () => {
      expect(isIngestibleBlacklisted("DRESS")).toBe(true);
      expect(isIngestibleBlacklisted("TOILET CLEANER")).toBe(true);
      expect(isIngestibleBlacklisted("ADDRESS")).toBe(false); // 'dress' inside 'address' shouldn't match whole word boundary \b
    });

    it("uses memoization cache and clears cache when reaching maximum cache size (2000 items)", () => {
      // Warm up cache with a specific keyword
      const keyword = "test-cache-keyword-dress";
      expect(isIngestibleBlacklisted(keyword)).toBe(true);
      // Second lookup accesses cache
      expect(isIngestibleBlacklisted(keyword)).toBe(true);

      // Fill cache to trigger max size eviction (2000 items)
      for (let i = 0; i < 2005; i++) {
        isIngestibleBlacklisted(`unique-phrase-${i}`);
      }

      // After eviction, lookups still return correct boolean values
      expect(isIngestibleBlacklisted("dress")).toBe(true);
      expect(isIngestibleBlacklisted("matcha")).toBe(false);
    });

    it("exports INGESTIBLE_EXCLUSIONS Set and INGESTIBLE_BLACKLIST array consistently", () => {
      expect(INGESTIBLE_EXCLUSIONS.size).toBeGreaterThan(0);
      expect(INGESTIBLE_BLACKLIST.length).toBe(INGESTIBLE_EXCLUSIONS.size);
      expect(INGESTIBLE_EXCLUSIONS.has("dress")).toBe(true);
      expect(INGESTIBLE_BLACKLIST).toContain("dress");
    });
  });

  describe("classifyProductDomain", () => {
    it("classifies INGESTIBLE_FOOD_POWDER by category or keyword", () => {
      expect(classifyProductDomain("Organic Matcha Green Tea Powder", "Grocery & Gourmet Food")).toBe("INGESTIBLE_FOOD_POWDER");
      expect(classifyProductDomain("Unflavored Collagen Peptides", "Health & Household")).toBe("INGESTIBLE_FOOD_POWDER");
      expect(classifyProductDomain("Ashwagandha Extract Capsules", "")).toBe("INGESTIBLE_FOOD_POWDER");
      expect(classifyProductDomain("Electrolytes Hydration Drink Mix", "Grocery")).toBe("INGESTIBLE_FOOD_POWDER");
      expect(classifyProductDomain("Probiotic Superfood Gummies", "Supplements")).toBe("INGESTIBLE_FOOD_POWDER");
    });

    it("classifies BEAUTY_PERSONAL_CARE by category or keyword", () => {
      expect(classifyProductDomain("Hydrating Facial Moisturizing Serum", "Beauty & Personal Care")).toBe("BEAUTY_PERSONAL_CARE");
      expect(classifyProductDomain("Body Lotion Cream", "Personal Care")).toBe("BEAUTY_PERSONAL_CARE");
      expect(classifyProductDomain("Anti-Aging Skincare Soap", "")).toBe("BEAUTY_PERSONAL_CARE");
    });

    it("classifies PET_SUPPLIES by category or keyword", () => {
      expect(classifyProductDomain("Freeze Dried Salmon Dog Treats", "Pet Supplies")).toBe("PET_SUPPLIES");
      expect(classifyProductDomain("Cat Litter Box Mat", "Pet")).toBe("PET_SUPPLIES");
      expect(classifyProductDomain("Puppy Training Chew Toys", "")).toBe("PET_SUPPLIES");
    });

    it("classifies HARDWARE_DURABLE by category or keyword", () => {
      expect(classifyProductDomain("Solid Titanium Espresso Puck Stand Holder", "Home & Kitchen")).toBe("HARDWARE_DURABLE");
      expect(classifyProductDomain("Heavy Duty Cable Raceway Channel", "Tools & Home Improvement")).toBe("HARDWARE_DURABLE");
      expect(classifyProductDomain("CNC Machined Aluminum Mounting Bracket", "Industrial & Scientific")).toBe("HARDWARE_DURABLE");
      expect(classifyProductDomain("Pickleball Paddle Weight Tape", "Sports & Outdoors")).toBe("HARDWARE_DURABLE");
    });

    it("classifies GENERAL_CONSUMER for non-matching queries and categories", () => {
      expect(classifyProductDomain("Generic Plastic Notebook Cover", "Office Products")).toBe("GENERAL_CONSUMER");
      expect(classifyProductDomain("Paper Gift Card Envelope", "Stationery")).toBe("GENERAL_CONSUMER");
      expect(classifyProductDomain("", "")).toBe("GENERAL_CONSUMER");
    });
  });

  describe("extractReviewSentimentClusters", () => {
    it("clusters ReviewTextSnippet array filtered by rating <= 2 into functional buckets", () => {
      const snippets = [
        { rating: 1, text: "The pouch zip-lock got unsealed and leaked powder everywhere." },
        { rating: 2, text: "Clumps horribly in cold water and leaves a bitter aftertaste." },
        { rating: 1, text: "Dimensions were smaller than pictured on the listing photo." },
        { rating: 1, text: "Caused bad stomach upset and vomiting after drinking." },
        { rating: 5, text: "Awesome product, loved it!" } // should be filtered out
      ];

      const clusters = extractReviewSentimentClusters(snippets, "Grocery & Gourmet Food", "Organic Matcha Powder");
      expect(clusters.length).toBeGreaterThan(0);
      expect(clusters.length).toBeLessThanOrEqual(4);

      const totalPct = clusters.reduce((sum, c) => sum + c.frequencyPercent, 0);
      expect(totalPct).toBe(100);

      clusters.forEach((cluster) => {
        expect(cluster.id).toBeDefined();
        expect(cluster.category).toBeDefined();
        expect(cluster.starImpactEstimate).toBeLessThan(0);
        expect(cluster.sampleQuotes.length).toBeGreaterThan(0);
        expect(cluster.rootCauseEngineeringAnalysis).toBeDefined();
        expect(cluster.manufacturingSolutionSpec).toBeDefined();
        expect(cluster.differentiationAngle).toBeDefined();
        expect(cluster.bulletPointHighlight).toBeDefined();
      });
    });

    it("clusters raw string array inputs", () => {
      const rawReviews = [
        "Bag arrived damaged and leaking in the box.",
        "Quality is cheap and plastic cracked after 2 days."
      ];

      const clusters = extractReviewSentimentClusters(rawReviews, "Home & Kitchen", "Coffee Organizer");
      expect(clusters.length).toBeGreaterThan(0);
      const totalPct = clusters.reduce((sum, c) => sum + c.frequencyPercent, 0);
      expect(totalPct).toBe(100);
    });

    it("returns fallback teardown clusters when review list is empty", () => {
      const clusters = extractReviewSentimentClusters([], "Grocery & Gourmet Food", "Matcha Powder");
      expect(clusters.length).toBe(4);
      expect(clusters[0].id).toBeDefined();
    });

    it("falls back to CATEGORY_SEMANTIC_TOKENS when reviews do not match core bucket keywords", () => {
      // Use domain-specific terms like "greasy", "redness" which are in BEAUTY_PERSONAL_CARE semantic tokens
      // but NOT in core bucket keywords
      const semanticReviews = [
        "Leaves skin feeling greasy and severe redness.",
        "Strong artificial scent and sticky texture."
      ];

      const clusters = extractReviewSentimentClusters(semanticReviews, "Beauty & Personal Care", "Facial Serum");
      expect(clusters.length).toBeGreaterThan(0);
      expect(clusters[0].id).toMatch(/defect-cluster-/);
      expect(clusters[0].rootCauseEngineeringAnalysis).toContain("TF-IDF N-gram complaint cluster");
    });
  });

  describe("generateReviewTeardownAnalysis", () => {
    it("generates teardown report for INGESTIBLE_FOOD_POWDER domain", () => {
      const report = generateReviewTeardownAnalysis("Organic Matcha Powder", "Grocery & Gourmet Food");

      expect(report.targetAsinOrKeyword).toBe("Organic Matcha Powder");
      expect(report.totalReviewsAnalyzed).toBeGreaterThan(0);
      expect(report.overallCustomerSentimentScore).toBeGreaterThan(0);
      expect(report.topComplaintClusters.length).toBe(4);
      expect(report.customerWishlistFeatures.length).toBeGreaterThan(0);
      expect(report.criticalFixPriorities.length).toBeGreaterThan(0);
      expect(report.generatedAt).toBeGreaterThan(0);

      const json = JSON.stringify(report).toLowerCase();
      expect(json).toMatch(/freeze-dried|solubility|tin|scoop/);
    });

    it("generates teardown report for BEAUTY_PERSONAL_CARE domain", () => {
      const report = generateReviewTeardownAnalysis("Vitamin C Facial Serum", "Beauty & Personal Care");
      expect(report.topComplaintClusters.length).toBe(4);
      const json = JSON.stringify(report).toLowerCase();
      expect(json).toMatch(/pump|vacuum|comedogenic|serum|greasy/);
    });

    it("generates teardown report for PET_SUPPLIES domain", () => {
      const report = generateReviewTeardownAnalysis("Single Ingredient Salmon Dog Treats", "Pet Supplies");
      expect(report.topComplaintClusters.length).toBe(4);
      const json = JSON.stringify(report).toLowerCase();
      expect(json).toMatch(/dog|treats|grain-free|palatability|pet/);
    });

    it("generates teardown report for HARDWARE_DURABLE domain with custom materials", () => {
      const report = generateReviewTeardownAnalysis("Solid Metal Mounting Bracket", "Tools & Home Improvement", ["Titanium Alloy"]);
      expect(report.topComplaintClusters.length).toBe(4);
      const json = JSON.stringify(report);
      expect(json).toContain("Titanium Alloy");
    });

    it("generates teardown report for GENERAL_CONSUMER domain", () => {
      const report = generateReviewTeardownAnalysis("Generic Notebook Binder", "Office Products");
      expect(report.topComplaintClusters.length).toBe(4);
      const json = JSON.stringify(report).toLowerCase();
      expect(json).toMatch(/flimsy|dimensions|packaging|materials/);
    });

    it("handles default fallback values when target string is empty", () => {
      const report = generateReviewTeardownAnalysis("");
      expect(report.targetAsinOrKeyword).toBe("Competitor Best Seller");
    });
  });

  describe("generateCategoryAwareAudit", () => {
    it("generates audit for INGESTIBLE_FOOD_POWDER domain", () => {
      const audit = generateCategoryAwareAudit("Matcha Powder", "Grocery & Gourmet Food");

      expect(audit.targetProduct).toBe("Matcha Powder");
      expect(audit.estimatedMonthlySales).toBeGreaterThan(0);
      expect(audit.vulnerabilityScore).toBeGreaterThanOrEqual(80);
      expect(audit.weaknesses.length).toBeGreaterThan(0);
      expect(audit.listingGaps.length).toBeGreaterThan(0);
      expect(audit.recommendedBundlingOrImprovement).toBeDefined();
      expect(audit.targetPriceToDisrupt).toBeGreaterThan(0);
      expect(audit.estimatedBreakEvenPpc).toBeGreaterThan(0);
      expect(audit.unfairAdvantageAngles.length).toBeGreaterThan(0);

      const json = JSON.stringify(audit).toLowerCase();
      expect(json).toMatch(/solubility|tin|scoop|subscribe/);
    });

    it("generates audit for BEAUTY_PERSONAL_CARE domain", () => {
      const audit = generateCategoryAwareAudit("Face Serum", "Beauty & Personal Care");
      expect(audit.vulnerabilityScore).toBe(82);
      const json = JSON.stringify(audit).toLowerCase();
      expect(json).toMatch(/airless|vacuum|comedogenic|dermatologist/);
    });

    it("generates audit for PET_SUPPLIES domain", () => {
      const audit = generateCategoryAwareAudit("Dog Chews", "Pet Supplies");
      expect(audit.vulnerabilityScore).toBe(85);
      const json = JSON.stringify(audit).toLowerCase();
      expect(json).toMatch(/freeze-dried|human-grade|pet/);
    });

    it("generates audit for HARDWARE_DURABLE domain", () => {
      const audit = generateCategoryAwareAudit("Metal Bracket", "Tools & Home Improvement");
      expect(audit.vulnerabilityScore).toBe(84);
      const json = JSON.stringify(audit).toLowerCase();
      expect(json).toMatch(/cnc|joint|wrench|hardware/);
    });

    it("generates audit for GENERAL_CONSUMER domain", () => {
      const audit = generateCategoryAwareAudit("Plastic Folder", "Office Products");
      expect(audit.vulnerabilityScore).toBe(80);
      const json = JSON.stringify(audit).toLowerCase();
      expect(json).toMatch(/flimsy|dimensions|reinforced/);
    });

    it("handles default fallback values when target string is empty", () => {
      const audit = generateCategoryAwareAudit("");
      expect(audit.targetProduct).toBe("Incumbent Market Leader");
    });
  });
});
