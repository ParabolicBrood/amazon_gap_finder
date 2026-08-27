import { describe, it, expect } from "vitest";
import { evaluatePathBRegulatoryGate } from "../../src/services/dataSanitizer";
import { AutoPilotHunterSession } from "../../src/services/autopilotHunterEngine";

describe("Regulatory Path B & IP Gate Enforcement", () => {
  describe("Prohibited Supplement Claims & Trademarks", () => {
    it("should purge 100% of medical, therapeutic, and trademarked terms", () => {
      const prohibitedSeeds = [
        "cortisol blocker powder",
        "liquid iv electrolyte sticks",
        "fda approved berberine weight loss",
        "stanley cup accessories"
      ];

      for (const seed of prohibitedSeeds) {
        const result = evaluatePathBRegulatoryGate(seed);
        expect(result.isPurged).toBe(true);
        expect(result.purgeReason).toBeTruthy();
      }
    });
  });

  describe("Approved Format Acceptance", () => {
    it("should confirm valid non-gated formats pass through cleanly to the analysis pipeline", () => {
      const approvedSeeds = [
        "hibiscus tea powder",
        "espresso puck screen",
        "cast iron scraper"
      ];

      for (const seed of approvedSeeds) {
        const result = evaluatePathBRegulatoryGate(seed);
        expect(result.isPurged).toBe(false);
        expect(result.classification).toBe("Path B (Conventional Grocery/Hardware/Accessory)");
      }
    });
  });
});
