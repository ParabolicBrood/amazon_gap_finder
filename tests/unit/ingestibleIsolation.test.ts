import { describe, it, expect } from "vitest";
import { isIngestibleQuery } from "../../src/utils/sanitizeText";
import { generateReviewTeardownAnalysis } from "../../src/services/reviewDefectMiningEngine";
import { buildOptimizedListing } from "../../src/services/listingOptimizerEngine";

describe("Ingestible & Grocery Isolation Tests", () => {
  const ingestibleQueries = [
    "gluta tea",
    "berberine powder",
    "carnivore electrolytes",
    "turmeric extract",
    "matcha powder",
    "creatine monohydrate drink mix",
    "collagen capsules"
  ];

  const forbiddenHardwareTokens = [
    "6061",
    "cnc",
    "aircraft",
    "latch",
    "hinge",
    "eva hard-shell",
    "eva shockproof"
  ];

  it("correctly identifies ingestible queries and categories", () => {
    for (const q of ingestibleQueries) {
      expect(isIngestibleQuery(q)).toBe(true);
    }
    expect(isIngestibleQuery("random item", "Grocery & Gourmet Food")).toBe(true);
    expect(isIngestibleQuery("random item", "Health & Household")).toBe(true);
    expect(isIngestibleQuery("magnetic puck screen holder", "Home & Kitchen")).toBe(false);
  });

  it("ensures review defect miner emits ZERO hardware/mechanical strings for ingestibles", () => {
    for (const q of ingestibleQueries) {
      const teardown = generateReviewTeardownAnalysis(q, "Grocery & Gourmet Food");
      const fullText = JSON.stringify(teardown).toLowerCase();

      for (const token of forbiddenHardwareTokens) {
        expect(fullText).not.toContain(token);
      }

      // Verify food/supplement specific points are present
      expect(
        fullText.includes("solubility") ||
        fullText.includes("stick packs") ||
        fullText.includes("sachets") ||
        fullText.includes("clump")
      ).toBe(true);
    }
  });

  it("ensures listing optimizer engine emits ZERO hardware strings for ingestible listings", () => {
    for (const q of ingestibleQueries) {
      const listing = buildOptimizedListing({
        productTitle: q,
        coreKeyword: q,
        category: "Grocery & Gourmet Food",
        gapKeywords: [`organic ${q}`, `${q} travel packets`, `${q} stick packs`]
      });

      const fullText = JSON.stringify(listing).toLowerCase();

      for (const token of forbiddenHardwareTokens) {
        expect(fullText).not.toContain(token);
      }

      // Verify food/supplement specific points are present
      expect(
        fullText.includes("dissolution") ||
        fullText.includes("stick packs") ||
        fullText.includes("freshness") ||
        fullText.includes("micro-milled")
      ).toBe(true);
    }
  });
});
