import { describe, it, expect } from "vitest";
import {
  isIngestibleBlacklisted,
  classifyProductDomain,
  extractReviewSentimentClusters,
  generateReviewTeardownAnalysis,
  generateCategoryAwareAudit,
  INGESTIBLE_EXCLUSIONS,
  INGESTIBLE_BLACKLIST,
  CATEGORY_SEMANTIC_TOKENS,
  ProductDomainType
} from "../../src/services/reviewDefectMiningEngine";

describe("Review Defect Mining Engine Unit Tests", () => {
  describe("Ingestible Blacklist Detection (isIngestibleBlacklisted)", () => {
    it("returns false for empty or whitespace inputs", () => {
      expect(isIngestibleBlacklisted("")).toBe(false);
      expect(isIngestibleBlacklisted("   ")).toBe(false);
    });

    it("correctly identifies non-consumable blacklisted keywords", () => {
      expect(isIngestibleBlacklisted("Women Dress Outfit")).toBe(true);
      expect(isIngestibleBlacklisted("Acrylic Nail Dip Powder")).toBe(true);
      expect(isIngestibleBlacklisted("Stainless Steel Whisk Wand")).toBe(true);
      expect(isIngestibleBlacklisted("Toilet Cleaner Spray")).toBe(true);
      expect(isIngestibleBlacklisted("Keychain Ring")).toBe(true);
    });

    it("returns false for genuine consumable/ingestible keywords", () => {
      expect(isIngestibleBlacklisted("Matcha Green Tea Powder")).toBe(false);
      expect(isIngestibleBlacklisted("Whey Protein Powder Isolate")).toBe(false);
      expect(isIngestibleBlacklisted("Ashwagandha Root Capsules")).toBe(false);
      expect(isIngestibleBlacklisted("Electrolyte Powder Sticks")).toBe(false);
    });

    it("memoizes lookup results in cache and handles high volume without throwing", () => {
      // First call (cache miss -> set)
      expect(isIngestibleBlacklisted("Matcha Powder")).toBe(false);
      // Second call (cache hit)
      expect(isIngestibleBlacklisted("Matcha Powder")).toBe(false);

      // Populate cache beyond max size (2000) to exercise cache clearing code path
      for (let i = 0; i < 2050; i++) {
        isIngestibleBlacklisted(`unique-item-test-key-${i}`);
      }

      // Verify functionality remains intact after cache eviction
      expect(isIngestibleBlacklisted("Matcha Powder")).toBe(false);
      expect(isIngestibleBlacklisted("Cotton Shirt")).toBe(true);
    });

    it("exports INGESTIBLE_EXCLUSIONS set and INGESTIBLE_BLACKLIST array", () => {
      expect(INGESTIBLE_EXCLUSIONS instanceof Set).toBe(true);
      expect(Array.isArray(INGESTIBLE_BLACKLIST)).toBe(true);
      expect(INGESTIBLE_EXCLUSIONS.has("shirt")).toBe(true);
      expect(INGESTIBLE_BLACKLIST).toContain("shirt");
    });
  });

  describe("Product Domain Classification (classifyProductDomain)", () => {
    it("classifies INGESTIBLE_FOOD_POWDER by category or keyword", () => {
      expect(classifyProductDomain("Organic Powder", "Grocery & Gourmet Food")).toBe("INGESTIBLE_FOOD_POWDER");
      expect(classifyProductDomain("Organic Matcha Green Tea Powder", "")).toBe("INGESTIBLE_FOOD_POWDER");
      expect(classifyProductDomain("Collagen Peptides Powder Supplement", "Health & Household")).toBe("INGESTIBLE_FOOD_POWDER");
      expect(classifyProductDomain("Creatine Monohydrate Gummies", "")).toBe("INGESTIBLE_FOOD_POWDER");
      expect(classifyProductDomain("Probiotic Drink Beverage", "")).toBe("INGESTIBLE_FOOD_POWDER");
    });

    it("classifies BEAUTY_PERSONAL_CARE by category or keyword", () => {
      expect(classifyProductDomain("Anti-Aging Serum", "Beauty & Personal Care")).toBe("BEAUTY_PERSONAL_CARE");
      expect(classifyProductDomain("Hydrating Face Cream Lotion", "")).toBe("BEAUTY_PERSONAL_CARE");
      expect(classifyProductDomain("Moisturizer Skincare Shampoo", "")).toBe("BEAUTY_PERSONAL_CARE");
    });

    it("classifies PET_SUPPLIES by category or keyword", () => {
      expect(classifyProductDomain("Freeze Dried Salmon Treats", "Pet Supplies")).toBe("PET_SUPPLIES");
      expect(classifyProductDomain("Puppy Dog Chew Toy", "")).toBe("PET_SUPPLIES");
      expect(classifyProductDomain("Cat Litter Box", "")).toBe("PET_SUPPLIES");
    });

    it("classifies HARDWARE_DURABLE by category or keyword", () => {
      expect(classifyProductDomain("Heavy Duty Cable Raceway", "Tools & Home Improvement")).toBe("HARDWARE_DURABLE");
      expect(classifyProductDomain("Titanium Espresso Puck Screen Stand", "")).toBe("HARDWARE_DURABLE");
      expect(classifyProductDomain("CNC Machined Aluminum Bracket Mount", "")).toBe("HARDWARE_DURABLE");
      expect(classifyProductDomain("Stainless Steel Screw Bolt Wrench", "")).toBe("HARDWARE_DURABLE");
    });

    it("classifies GENERAL_CONSUMER when no specific domain keywords match", () => {
      expect(classifyProductDomain("Generic Paper Notebook", "Office Supplies")).toBe("GENERAL_CONSUMER");
      expect(classifyProductDomain("", "")).toBe("GENERAL_CONSUMER");
    });
  });

  describe("Review Sentiment Extraction & Clustering (extractReviewSentimentClusters)", () => {
    it("filters negative reviews (rating <= 2) when rating objects are provided", () => {
      const mixedReviews = [
        { rating: 5, text: "Absolutely fantastic product, love it!" },
        { rating: 4, text: "Great quality overall." },
        { rating: 1, text: "Leaked in shipping, packaging bottle seal opened." },
        { rating: 2, text: "Material cracked and broken joint snapped on day 1." }
      ];

      const clusters = extractReviewSentimentClusters(mixedReviews, "Tools & Home Improvement", "Wrench Set");
      expect(clusters.length).toBeGreaterThan(0);
      const quotes = clusters.flatMap(c => c.sampleQuotes);
      expect(quotes.some(q => q.includes("Leaked") || q.includes("cracked"))).toBe(true);
      expect(quotes.some(q => q.includes("Absolutely fantastic"))).toBe(false);
    });

    it("handles array of raw strings as reviews", () => {
      const stringReviews = [
        "The bottle lid seal leaked all over the package.",
        "Smaller size than advertised photo, wrong dimensions."
      ];

      const clusters = extractReviewSentimentClusters(stringReviews, "Beauty", "Face Lotion");
      expect(clusters.length).toBe(2);
      const categories = clusters.map(c => c.category);
      expect(categories).toContain("Packaging / Logistics Failures");
      expect(categories).toContain("Expectation / Sizing Mismatches");
    });

    it("matches all 4 core functional buckets and computes frequencies summing to 100%", () => {
      const comprehensiveReviews = [
        "The jar arrived unsealed and leaked shipping box damaged.",
        "The motor clumping performance defect is cheap and broken.",
        "Smaller dimensions than photo advertised, tiny size.",
        "Caused stomach upset vomiting diarrhea allergy sickness."
      ];

      const clusters = extractReviewSentimentClusters(comprehensiveReviews, "Grocery", "Matcha");
      expect(clusters.length).toBe(4);

      const totalPct = clusters.reduce((sum, c) => sum + c.frequencyPercent, 0);
      expect(totalPct).toBe(100);

      const safetyCluster = clusters.find(c => c.category === "Safety / Adverse Effects");
      expect(safetyCluster?.starImpactEstimate).toBe(-1.4);

      const qualityCluster = clusters.find(c => c.category === "Product Quality / Performance Failures");
      expect(qualityCluster?.starImpactEstimate).toBe(-1.2);

      const packagingCluster = clusters.find(c => c.category === "Packaging / Logistics Failures");
      expect(packagingCluster?.starImpactEstimate).toBe(-0.8);

      const sizingCluster = clusters.find(c => c.category === "Expectation / Sizing Mismatches");
      expect(sizingCluster?.starImpactEstimate).toBe(-0.6);
    });

    it("falls back to domain semantic tokens when core bucket keywords are absent", () => {
      // Reviews containing domain semantic tokens (e.g. "redness", "clogged") without core bucket keywords
      const domainTokenReviews = [
        "Caused redness and clogged pores.",
        "Left skin feeling sticky."
      ];

      const clusters = extractReviewSentimentClusters(domainTokenReviews, "Beauty & Personal Care", "Face Cream");
      expect(clusters.length).toBeGreaterThan(0);
      expect(clusters[0].rootCauseEngineeringAnalysis).toContain("TF-IDF N-gram complaint cluster centered on");
      expect(clusters[0].differentiationAngle).toContain("Eliminates");
    });

    it("falls back to default generated teardown analysis when empty review list is provided", () => {
      const clusters = extractReviewSentimentClusters([], "Grocery & Gourmet Food", "Organic Matcha Powder");
      expect(clusters.length).toBeGreaterThan(0);
      expect(clusters[0].id).toBe("defect-1");
    });
  });

  describe("Review Teardown Report Generation (generateReviewTeardownAnalysis)", () => {
    it("generates report for INGESTIBLE_FOOD_POWDER domain with specific defects and wishlist", () => {
      const report = generateReviewTeardownAnalysis("Organic Matcha Powder", "Grocery & Gourmet Food");

      expect(report.targetAsinOrKeyword).toBe("Organic Matcha Powder");
      expect(report.totalReviewsAnalyzed).toBe(1420);
      expect(report.negativeReviewRatio).toBe(23.5);
      expect(report.topComplaintClusters.length).toBe(4);

      const clusterText = JSON.stringify(report.topComplaintClusters);
      expect(clusterText).toContain("clumping");
      expect(clusterText).toContain("zipper");
      expect(clusterText).toContain("scoop");

      const wishlistText = JSON.stringify(report.customerWishlistFeatures);
      expect(wishlistText).toContain("Travel Single-Serve Stick Packs");
      expect(wishlistText).toContain("Airtight UV-Shielded Metal Tin Canister");
    });

    it("generates report for BEAUTY_PERSONAL_CARE domain", () => {
      const report = generateReviewTeardownAnalysis("Hydrating Skin Serum", "Beauty & Personal Care");

      expect(report.topComplaintClusters.length).toBe(4);
      const clusterText = JSON.stringify(report.topComplaintClusters);
      expect(clusterText).toContain("greasy");
      expect(clusterText).toContain("pump");
      expect(clusterText).toContain("breakout");

      const wishlistText = JSON.stringify(report.customerWishlistFeatures);
      expect(wishlistText).toContain("Airless Vacuum Pump Dispenser");
    });

    it("generates report for PET_SUPPLIES domain", () => {
      const report = generateReviewTeardownAnalysis("Organic Dog Treats", "Pet Supplies");

      expect(report.topComplaintClusters.length).toBe(4);
      const clusterText = JSON.stringify(report.topComplaintClusters);
      expect(clusterText).toContain("chemical smell");
      expect(clusterText).toContain("stomach");

      const wishlistText = JSON.stringify(report.customerWishlistFeatures);
      expect(wishlistText).toContain("Re-Sealable Moisture-Lock Zip Bag");
    });

    it("generates report for HARDWARE_DURABLE domain with optional custom materials", () => {
      const reportDefaultMat = generateReviewTeardownAnalysis("Espresso Puck Screen Holder", "Tools & Home Improvement");
      expect(JSON.stringify(reportDefaultMat.topComplaintClusters)).toContain("6061 Anodized Aluminum");

      const reportCustomMat = generateReviewTeardownAnalysis("Espresso Puck Screen Holder", "Tools & Home Improvement", ["Titanium Alloy Grade 5"]);
      expect(JSON.stringify(reportCustomMat.topComplaintClusters)).toContain("Titanium Alloy Grade 5");
    });

    it("generates report for GENERAL_CONSUMER domain", () => {
      const report = generateReviewTeardownAnalysis("Generic Paper Notebook", "Office Products");

      expect(report.topComplaintClusters.length).toBe(4);
      const clusterText = JSON.stringify(report.topComplaintClusters);
      expect(clusterText).toContain("flimsy");
      expect(clusterText).toContain("dimensions");
    });

    it("uses default fallback product title when empty string is provided", () => {
      const report = generateReviewTeardownAnalysis("  ", "");
      expect(report.targetAsinOrKeyword).toBe("Competitor Best Seller");
    });
  });

  describe("Category Aware Audit Generation (generateCategoryAwareAudit)", () => {
    it("generates audit for INGESTIBLE_FOOD_POWDER domain", () => {
      const audit = generateCategoryAwareAudit("Matcha Green Tea Powder", "Grocery & Gourmet Food");

      expect(audit.targetProduct).toBe("Matcha Green Tea Powder");
      expect(audit.vulnerabilityScore).toBe(88);
      expect(audit.estimatedMonthlySales).toBe(2850);
      expect(audit.targetPriceToDisrupt).toBe(28.99);

      const weaknesses = JSON.stringify(audit.weaknesses);
      expect(weaknesses).toContain("Solubility");
      expect(weaknesses).toContain("Zipper Pouch");

      const angles = JSON.stringify(audit.unfairAdvantageAngles);
      expect(angles).toContain("Instant Cold-Water Soluble");
    });

    it("generates audit for BEAUTY_PERSONAL_CARE domain", () => {
      const audit = generateCategoryAwareAudit("Retinol Face Cream", "Beauty & Personal Care");

      expect(audit.vulnerabilityScore).toBe(82);
      expect(audit.estimatedMonthlySales).toBe(2100);
      const weaknesses = JSON.stringify(audit.weaknesses);
      expect(weaknesses).toContain("Greasy Residue");
    });

    it("generates audit for PET_SUPPLIES domain", () => {
      const audit = generateCategoryAwareAudit("Freeze Dried Dog Treats", "Pet Supplies");

      expect(audit.vulnerabilityScore).toBe(85);
      expect(audit.estimatedMonthlySales).toBe(1950);
      const weaknesses = JSON.stringify(audit.weaknesses);
      expect(weaknesses).toContain("Chemical Odor");
    });

    it("generates audit for HARDWARE_DURABLE domain", () => {
      const audit = generateCategoryAwareAudit("Heavy Duty Wall Mount", "Tools & Home Improvement");

      expect(audit.vulnerabilityScore).toBe(84);
      expect(audit.estimatedMonthlySales).toBe(3400);
      const weaknesses = JSON.stringify(audit.weaknesses);
      expect(weaknesses).toContain("Material Durability");
    });

    it("generates audit for GENERAL_CONSUMER domain", () => {
      const audit = generateCategoryAwareAudit("Generic Paper Notebook", "Office Products");

      expect(audit.vulnerabilityScore).toBe(80);
      expect(audit.estimatedMonthlySales).toBe(1800);
      const weaknesses = JSON.stringify(audit.weaknesses);
      expect(weaknesses).toContain("Flimsy Material Quality");
    });

    it("uses default fallback title when empty input is supplied", () => {
      const audit = generateCategoryAwareAudit("", "");
      expect(audit.targetProduct).toBe("Incumbent Market Leader");
    });
  });

  describe("Category Semantic Tokens Export", () => {
    it("contains semantic token arrays for all 5 product domain types", () => {
      const domainKeys: ProductDomainType[] = [
        "INGESTIBLE_FOOD_POWDER",
        "BEAUTY_PERSONAL_CARE",
        "PET_SUPPLIES",
        "HARDWARE_DURABLE",
        "GENERAL_CONSUMER"
      ];

      domainKeys.forEach(domain => {
        expect(Array.isArray(CATEGORY_SEMANTIC_TOKENS[domain])).toBe(true);
        expect(CATEGORY_SEMANTIC_TOKENS[domain].length).toBeGreaterThan(0);
      });
    });
  });
});
