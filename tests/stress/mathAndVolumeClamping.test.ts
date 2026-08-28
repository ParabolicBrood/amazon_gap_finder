import { describe, it, expect } from "vitest";
import {
  analyzeBlueOceanKeyword,
  segmentPage1Competitors,
  detectSubstituteSpillover,
  calculateEstimatedSearchVolume
} from "../../src/services/blueOceanMethodEngine";
import { calculateViabilityScorecard } from "../../src/services/viabilityScorecardEngine";
import { generateProductionBlueprint } from "../../src/services/autopilotHunterEngine";

describe("Mathematical Calibration & Volume Clamping Accuracy", () => {
  describe("Substitute Inflation Resistance (Extreme Ratio Test)", () => {
    it("should clamp powder search volume strictly based on direct units and flag substitute spillover", () => {
      const keyword = "berberine powder";

      // 1 loose powder selling 200 units/mo + 20 capsule listings selling 50,000 units/mo
      const mockListings = [
        { title: "Pure Organic Berberine Powder 100g", boughtPastMonth: 200 },
        ...Array.from({ length: 20 }, (_, i) => ({
          title: `Berberine HCL Capsules 1200mg Premium Supplement #${i + 1}`,
          boughtPastMonth: 2500
        }))
      ];

      const segmentation = segmentPage1Competitors(mockListings, keyword);
      expect(segmentation.directCompetitorsCount).toBe(1);
      expect(segmentation.substituteInjectionsCount).toBe(20);
      expect(segmentation.directCompetitorMonthlySales).toBe(200);
      expect(segmentation.substituteMonthlySales).toBe(50000);

      const spillover = detectSubstituteSpillover(
        segmentation.directCompetitorsCount,
        segmentation.directCompetitorMonthlySales,
        segmentation.substituteInjectionsCount,
        segmentation.substituteMonthlySales
      );
      expect(spillover.isSpilloverDetected).toBe(true);

      const result = analyzeBlueOceanKeyword(keyword, 0, 1, undefined, true, mockListings);
      // 200 direct units with Health & Household category CVR calibration
      expect(result.estimatedMonthlySearches).toBe(2525);
      expect(result.estimatedMonthlySearches).toBeLessThanOrEqual(3000);
      expect(result.substituteSpillover).toBe(true);
    });
  });

  describe("Zero-Volume & Unindexed Edge Cases", () => {
    it("should output clean 0 or realistic long-tail floor <250/mo with SFR mapped correctly and no NaN/Infinity", () => {
      const resultZero = calculateEstimatedSearchVolume("asdfghjk qwerty");
      expect(resultZero.estimatedVolume).toBe(0);
      expect(resultZero.estimatedSFR).toBeGreaterThanOrEqual(3000000);

      const mockUnindexedListings = [{ title: "Unindexed Product Item", boughtPastMonth: 0 }];
      const resultLongTail = analyzeBlueOceanKeyword("unindexed niche long tail term", 2, 1, undefined, true, mockUnindexedListings);
      expect(resultLongTail.estimatedMonthlySearches).toBeLessThanOrEqual(250);
      expect(Number.isNaN(resultLongTail.viabilityScore)).toBe(false);
      expect(Number.isFinite(resultLongTail.viabilityScore)).toBe(true);
      expect(resultLongTail.viabilityScore).toBeGreaterThanOrEqual(0);

      const scorecard = calculateViabilityScorecard({
        searchVolume: 0,
        avgPrice: 0,
        notInTitlePercent: 0
      });
      expect(Number.isNaN(scorecard.overallScore)).toBe(false);
      expect(Number.isFinite(scorecard.overallScore)).toBe(true);
      expect(scorecard.overallScore).toBeGreaterThanOrEqual(0);
    });
  });

  describe("Supply-Void 4th Entrant Boundary Checks", () => {
    it("should project baseline 4th entrant floor >= 100 units/mo when <= 3 competitors sell >= 300 units/mo", () => {
      const blueprint1 = generateProductionBlueprint("berberine powder", 34.00, "powder", "Health", 1);
      expect(blueprint1.fourthEntrantBaselineUnits).toBeGreaterThanOrEqual(100);

      const blueprint3 = generateProductionBlueprint("berberine powder", 34.00, "powder", "Health", 3);
      expect(blueprint3.fourthEntrantBaselineUnits).toBeGreaterThanOrEqual(100);
    });

    it("should trigger SATURATED status when direct competitors > 8 or high title saturation occurs", () => {
      const mockSaturatedListings = Array.from({ length: 10 }, (_, i) => ({
        title: `Berberine Powder Premium Supplement #${i + 1}`,
        boughtPastMonth: 1000
      }));

      const result = analyzeBlueOceanKeyword("berberine powder", 0, 1, undefined, true, mockSaturatedListings);
      expect(result.status).toBe("⚠️ SATURATED");
    });
  });
});
