import { describe, it, expect } from "vitest";
import {
  classifyProductDomain,
  generateReviewTeardownAnalysis,
  generateCategoryAwareAudit
} from "../../src/services/reviewDefectMiningEngine";

describe("ASIN Reverse Auditor & Teardown Engine", () => {
  describe("Domain Classification", () => {
    it("classifies ingestible powder / grocery ASINs correctly", () => {
      const domain1 = classifyProductDomain("B0FGWMX6R6 Organic Matcha Green Tea Powder 100g", "Grocery & Gourmet Food");
      expect(domain1).toBe("INGESTIBLE_FOOD_POWDER");

      const domain2 = classifyProductDomain("Unflavored Collagen Peptides Powder Supplement", "Health & Household");
      expect(domain2).toBe("INGESTIBLE_FOOD_POWDER");

      const domain3 = classifyProductDomain("Organic Ashwagandha Root Extract Capsules", "Grocery & Gourmet Food");
      expect(domain3).toBe("INGESTIBLE_FOOD_POWDER");
    });

    it("classifies hardware / durable ASINs correctly", () => {
      const domain1 = classifyProductDomain("Solid Titanium Espresso Puck Stand Holder", "Home & Kitchen");
      expect(domain1).toBe("HARDWARE_DURABLE");

      const domain2 = classifyProductDomain("Heavy Duty Desk Cable Channel Spine Raceway", "Tools & Home Improvement");
      expect(domain2).toBe("HARDWARE_DURABLE");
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

      // Check listing asset gaps focus on food/powder assets
      const combinedGaps = JSON.stringify(audit.listingGaps).toLowerCase();
      expect(combinedGaps).toMatch(/solubility|coa|certificate|recipe|subscribe/);

      // Check differentiation / unfair advantage angles focus on powder/tin/scoop/stick packs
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
