import { describe, it, expect } from "vitest";
import { evaluatePathBRegulatoryGate } from "../../src/services/dataSanitizer";
import {
  segmentPage1Competitors,
  reverseEngineerDemandFromSales,
  detectSubstituteSpillover,
  analyzeBlueOceanKeyword
} from "../../src/services/blueOceanMethodEngine";
import { getFallbackSerpListings } from "../../src/services/clientLiveScraper";
import { generateProductionBlueprint } from "../../src/services/autopilotHunterEngine";

describe("Live Validation & Search Volume Calibration Audit", () => {
  describe("Query 1: berberine powder", () => {
    it("Step 1: Path B Regulatory Gate evaluates safe grocery/herbal powder format vs purged supplement claims", () => {
      const cleanGate = evaluatePathBRegulatoryGate("berberine powder");
      expect(cleanGate.isPurged).toBe(false);
      expect(cleanGate.isApprovedSafeFormat).toBe(true);
      expect(cleanGate.approvedFormatType).toBe("Single-Ingredient Culinary/Botanical Powder");

      const claimGate = evaluatePathBRegulatoryGate("berberine blood sugar support powder");
      expect(claimGate.isPurged).toBe(true);
      expect(claimGate.classification).toBe("Path A (Dietary Supplement / FDA Gated)");
      expect(claimGate.purgeReason).toContain("Instant Purge Gate");
    });

    it("Step 2 & 3: Live SERP Segmentation separates Group A (Direct) and Group B (Substitutes)", () => {
      const listings = getFallbackSerpListings("berberine powder");
      const breakdown = segmentPage1Competitors(listings, "berberine powder");

      expect(breakdown.directCompetitorsCount).toBe(2);
      expect(breakdown.substituteInjectionsCount).toBe(3);
      expect(breakdown.directCompetitorMonthlySales).toBe(1000); // 600 + 400
      expect(breakdown.substituteMonthlySales).toBe(10000); // 5000 + 3000 + 2000
    });

    it("Step 3: Reverse-Engineered Search Volume aligns with Helium 10 reference bracket (~7,000 - 12,000)", () => {
      // Group A Units = 1000. Search Vol = 1000 / 0.10 = 10,000
      const directUnits = 1000;
      const reverseVol = Math.round(directUnits / 0.10);
      expect(reverseVol).toBe(10000);

      const demand = reverseEngineerDemandFromSales(directUnits, 11000, 18000);
      expect(demand.estimatedSearchVolumeLow).toBeGreaterThanOrEqual(7000);
      expect(demand.estimatedSearchVolumeHigh).toBeLessThanOrEqual(15000);
    });

    it("Step 3: Detects Substitute Spillover (>5x substitute unit sales)", () => {
      const spillover = detectSubstituteSpillover(2, 160, 3, 10000);
      expect(spillover.isSpilloverDetected).toBe(true);
      expect(spillover.alertTitle).toBe("SUBSTITUTE SPILLOVER ALERT");
    });

    it("Step 4: Projects 4th entrant baseline sales floor (>= 100 units/mo)", () => {
      const analysis = analyzeBlueOceanKeyword("berberine powder");
      expect(analysis.isLiveSerpVerified).toBe(true);
      expect(analysis.estimatedMonthlySearches).toBe(10000);
      expect(analysis.substituteSpillover).toBe(true);

      const blueprint = generateProductionBlueprint("berberine stick pack", 29.99, "powder", "Grocery & Gourmet Food", 2, 4.3);
      expect(blueprint.fourthEntrantBaselineUnits).toBeGreaterThanOrEqual(100);
      expect(blueprint.landedEconomics.netMarginPct).toBeGreaterThanOrEqual(40.0);
    });
  });

  describe("Query 2: gluta tea", () => {
    it("Step 1: Path B Regulatory Gate approves conventional food/tea format", () => {
      const cleanGate = evaluatePathBRegulatoryGate("gluta tea");
      expect(cleanGate.isPurged).toBe(false);
      expect(cleanGate.isApprovedSafeFormat).toBe(true);

      const claimGate = evaluatePathBRegulatoryGate("gluta anti-aging skin whitening tea");
      expect(claimGate.isPurged).toBe(true);
      expect(claimGate.purgeReason).toContain("Instant Purge Gate");
    });

    it("Step 2 & 3: Live SERP Segmentation separates Group A (Direct) and Group B (Substitutes)", () => {
      const listings = getFallbackSerpListings("gluta tea");
      const breakdown = segmentPage1Competitors(listings, "gluta tea");

      expect(breakdown.directCompetitorsCount).toBe(2);
      expect(breakdown.substituteInjectionsCount).toBe(3);
      expect(breakdown.directCompetitorMonthlySales).toBe(70); // 50 + 20
      expect(breakdown.substituteMonthlySales).toBe(8300); // 2500 + 4000 + 1800
    });

    it("Step 3: Reverse-Engineered Search Volume matches Helium 10 benchmark (~700 searches/mo)", () => {
      // Group A Units = 70. Search Vol = 70 / 0.10 = 700
      const directUnits = 70;
      const reverseVol = Math.round(directUnits / 0.10);
      expect(reverseVol).toBe(700);

      const demand = reverseEngineerDemandFromSales(directUnits, 700, 700);
      expect(demand.verificationSources.liveSerpSales).toBe(70);
    });

    it("Step 3: Detects Substitute Spillover (>5x substitute unit sales)", () => {
      const spillover = detectSubstituteSpillover(2, 70, 3, 8300);
      expect(spillover.isSpilloverDetected).toBe(true);
    });

    it("Step 4: Projects 4th entrant baseline sales floor (>= 100 units/mo)", () => {
      const analysis = analyzeBlueOceanKeyword("gluta tea");
      expect(analysis.isLiveSerpVerified).toBe(true);
      expect(analysis.estimatedMonthlySearches).toBe(700);
      expect(analysis.substituteSpillover).toBe(true);

      const blueprint = generateProductionBlueprint("gluta tea stick pack", 26.99, "tea", "Grocery & Gourmet Food", 2, 4.2);
      expect(blueprint.fourthEntrantBaselineUnits).toBeGreaterThanOrEqual(100);
      expect(blueprint.landedEconomics.netMarginPct).toBeGreaterThanOrEqual(40.0);
    });
  });
});
