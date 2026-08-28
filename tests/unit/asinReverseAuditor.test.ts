import { describe, it, expect } from "vitest";
import {
  classifyProductDomain,
  generateReviewTeardownAnalysis,
  generateCategoryAwareAudit,
  extractReviewSentimentClusters,
  CATEGORY_SEMANTIC_TOKENS
} from "../../src/services/reviewDefectMiningEngine";
import { ALL_DEPARTMENTS, autoDetectCategory } from "../../src/utils/categoryDetector";

describe("ASIN Reverse Auditor & Teardown Engine", () => {
  describe("Category Auto-Detection Utility", () => {
    it("contains all standard Amazon departments", () => {
      expect(ALL_DEPARTMENTS).toContain("Grocery & Gourmet Food");
      expect(ALL_DEPARTMENTS).toContain("Health & Household");
      expect(ALL_DEPARTMENTS).toContain("Beauty & Personal Care");
      expect(ALL_DEPARTMENTS).toContain("Pet Supplies");
      expect(ALL_DEPARTMENTS).toContain("Home & Kitchen");
      expect(ALL_DEPARTMENTS).toContain("Tools & Home Improvement");
      expect(ALL_DEPARTMENTS).toContain("Industrial & Scientific");
      expect(ALL_DEPARTMENTS).toContain("Sports & Outdoors");
    });

    it("auto-detects categories correctly from titles and breadcrumbs", () => {
      expect(autoDetectCategory("Matcha Green Tea Powder")).toBe("Grocery & Gourmet Food");
      expect(autoDetectCategory("Collagen Peptides Supplement Capsules")).toBe("Health & Household");
      expect(autoDetectCategory("Facial Moisturizing Serum Cream")).toBe("Beauty & Personal Care");
      expect(autoDetectCategory("Freeze Dried Organic Dog Treats")).toBe("Pet Supplies");
      expect(autoDetectCategory("Heavy Duty Cord Cable Raceway Channel")).toBe("Tools & Home Improvement");
      expect(autoDetectCategory("3D Printer Filament Precision Scale", "Laboratory Equipment")).toBe("Industrial & Scientific");
      expect(autoDetectCategory("Lead Weight Tape for Pickleball Paddles")).toBe("Sports & Outdoors");
      expect(autoDetectCategory("Espresso Puck Screen Stand Holder")).toBe("Home & Kitchen");
    });
  });

  describe("Domain Classification", () => {
    it("classifies ingestible powder / grocery ASINs correctly", () => {
      const domain1 = classifyProductDomain("B0FGWMX6R6 Organic Matcha Green Tea Powder 100g", "Grocery & Gourmet Food");
      expect(domain1).toBe("INGESTIBLE_FOOD_POWDER");

      const domain2 = classifyProductDomain("Unflavored Collagen Peptides Powder Supplement", "Health & Household");
      expect(domain2).toBe("INGESTIBLE_FOOD_POWDER");

      const domain3 = classifyProductDomain("Organic Ashwagandha Root Extract Capsules", "Grocery & Gourmet Food");
      expect(domain3).toBe("INGESTIBLE_FOOD_POWDER");
    });

    it("classifies beauty, pet, and hardware ASINs correctly", () => {
      expect(classifyProductDomain("Anti-Aging Vitamin C Serum", "Beauty & Personal Care")).toBe("BEAUTY_PERSONAL_CARE");
      expect(classifyProductDomain("Freeze Dried Single Ingredient Salmon Dog Treats", "Pet Supplies")).toBe("PET_SUPPLIES");

      const domainHw = classifyProductDomain("Solid Titanium Espresso Puck Stand Holder", "Home & Kitchen");
      expect(domainHw).toBe("HARDWARE_DURABLE");
    });
  });

  describe("Review Sentiment Extraction & Semantic Token Clustering", () => {
    it("clusters live 1-star and 2-star reviews using TF-IDF / N-gram tokens into 4 core functional buckets", () => {
      const liveReviews = [
        { rating: 1, text: "Clumps horribly in cold water, leaves a bitter aftertaste." },
        { rating: 2, text: "The pouch zip seal broke on day 2 and fine green powder spilled everywhere." },
        { rating: 1, text: "No measuring scoop included, bottle size was much smaller than expected photo." },
        { rating: 1, text: "Caused bad stomach upset, nausea, and bloating after drinking." }
      ];

      const clusters = extractReviewSentimentClusters(liveReviews, "Grocery & Gourmet Food", "Organic Matcha Powder");
      expect(clusters.length).toBe(4);

      const categories = clusters.map(c => c.category);
      expect(categories).toContain("Product Quality / Performance Failures");
      expect(categories).toContain("Packaging / Logistics Failures");
      expect(categories).toContain("Expectation / Sizing Mismatches");
      expect(categories).toContain("Safety / Adverse Effects");

      // Verify percentage weights sum to 100%
      const totalPct = clusters.reduce((sum, c) => sum + c.frequencyPercent, 0);
      expect(totalPct).toBe(100);

      // Verify star impact estimates
      const safetyCluster = clusters.find(c => c.category === "Safety / Adverse Effects");
      expect(safetyCluster?.starImpactEstimate).toBe(-1.4);
    });

    it("defines standard semantic tokens for each product domain", () => {
      expect(CATEGORY_SEMANTIC_TOKENS.INGESTIBLE_FOOD_POWDER).toContain("clump");
      expect(CATEGORY_SEMANTIC_TOKENS.INGESTIBLE_FOOD_POWDER).toContain("bitter");
      expect(CATEGORY_SEMANTIC_TOKENS.INGESTIBLE_FOOD_POWDER).toContain("dissolve");
      expect(CATEGORY_SEMANTIC_TOKENS.INGESTIBLE_FOOD_POWDER).toContain("seal");
      expect(CATEGORY_SEMANTIC_TOKENS.INGESTIBLE_FOOD_POWDER).toContain("scoop");
      expect(CATEGORY_SEMANTIC_TOKENS.INGESTIBLE_FOOD_POWDER).toContain("aftertaste");

      expect(CATEGORY_SEMANTIC_TOKENS.BEAUTY_PERSONAL_CARE).toContain("greasy");
      expect(CATEGORY_SEMANTIC_TOKENS.BEAUTY_PERSONAL_CARE).toContain("pump");

      expect(CATEGORY_SEMANTIC_TOKENS.PET_SUPPLIES).toContain("refused");
      expect(CATEGORY_SEMANTIC_TOKENS.HARDWARE_DURABLE).toContain("snapped");
    });
  });

  describe("Ingestible Powder Teardown & Audit Output", () => {
    const powderQuery = "B0FGWMX6R6 Organic Matcha Green Tea Powder 100g";
    const powderCategory = "Grocery & Gourmet Food";

    it("returns food/powder packaging defects and stick-pack/tin differentiation strategies", () => {
      const audit = generateCategoryAwareAudit(powderQuery, powderCategory);

      expect(audit.targetProduct).toBe(powderQuery);
      expect(audit.vulnerabilityScore).toBeGreaterThanOrEqual(80);

      // Check weaknesses focus on powder/solubility/packaging/scoop
      const combinedWeaknesses = JSON.stringify(audit.weaknesses).toLowerCase();
      expect(combinedWeaknesses).toMatch(/clumping|solubility|dissolve|zipper|pouch|tin|scoop/);

      // Check listing asset gaps focus on food/powder assets (lab assay / COA, solubility video, Subscribe & Save)
      const combinedGaps = JSON.stringify(audit.listingGaps).toLowerCase();
      expect(combinedGaps).toMatch(/solubility|coa|certificate|recipe|subscribe/);

      // Check differentiation / unfair advantage angles focus on powder/tin/scoop/subscribe & save
      const combinedAngles = JSON.stringify(audit.unfairAdvantageAngles).toLowerCase();
      expect(combinedAngles).toMatch(/soluble|tin|scoop|subscribe/);
    });

    it("returns food/powder review teardown report with clumping and micro-scoop specs", () => {
      const report = generateReviewTeardownAnalysis(powderQuery, powderCategory);

      expect(report.topComplaintClusters.length).toBeGreaterThan(0);
      const combinedClusters = JSON.stringify(report.topComplaintClusters).toLowerCase();
      expect(combinedClusters).toMatch(/clump|solubility|tin|scoop/);

      const combinedWishlist = JSON.stringify(report.customerWishlistFeatures).toLowerCase();
      expect(combinedWishlist).toMatch(/tin|stick|pack|scoop/);
    });

    it("emits ZERO static hardware strings for grocery/powder ASINs", () => {
      const audit = generateCategoryAwareAudit(powderQuery, powderCategory);
      const report = generateReviewTeardownAnalysis(powderQuery, powderCategory);

      const auditJson = JSON.stringify(audit).toLowerCase();
      const reportJson = JSON.stringify(report).toLowerCase();

      const forbiddenHardwareStrings = ["weld", "titanium", "wrench", "hinge"];

      forbiddenHardwareStrings.forEach((hw) => {
        expect(auditJson).not.toContain(hw);
        expect(reportJson).not.toContain(hw);
      });
    });
  });

  describe("Hardware / Durable Teardown & Audit Output", () => {
    const hwQuery = "Solid Titanium Espresso Puck Stand Holder";
    const hwCategory = "Tools & Home Improvement";

    it("returns mechanical defect analysis and hardware inclusion strategies", () => {
      const audit = generateCategoryAwareAudit(hwQuery, hwCategory);

      expect(audit.targetProduct).toBe(hwQuery);
      const combinedWeaknesses = JSON.stringify(audit.weaknesses).toLowerCase();
      expect(combinedWeaknesses).toMatch(/joint|weld|material|wrench|tool|durability/);

      const combinedGaps = JSON.stringify(audit.listingGaps).toLowerCase();
      expect(combinedGaps).toMatch(/3d|diagram|fit|guide|video/);
    });
  });
});
