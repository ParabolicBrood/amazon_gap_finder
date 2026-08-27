import { describe, it, expect } from "vitest";
import {
  AutoPilotHunterSession,
  generateProductionBlueprint
} from "../../src/services/autopilotHunterEngine";

describe("Autonomous Idea Discovery Engine (Zero-CSV Hunting)", () => {
  it("generates production blueprint with landed unit economics and 4th entrant baselines", () => {
    const blueprint = generateProductionBlueprint("herbal tea stick pack", 29.99, "tea", "Grocery & Gourmet Food", 2, 4.1);

    expect(blueprint).toBeDefined();
    expect(blueprint.landedEconomics.retailAsp).toBe(29.99);
    expect(blueprint.landedEconomics.netMarginPct).toBeGreaterThanOrEqual(40.0);
    expect(blueprint.fourthEntrantBaselineUnits).toBeGreaterThanOrEqual(100);
    expect(blueprint.fourthEntrantBaselineUnits).toBeLessThanOrEqual(250);
    expect(blueprint.alibabaRfqScript).toContain("conventional food/tea");
    expect(blueprint.backendSearchTerms.length).toBeLessThanOrEqual(5);
  });

  it("detects Ghost Towns and Garbage Monopolies correctly", () => {
    const ghostTown = generateProductionBlueprint("unique niche tool", 34.99, "tool", "Tools & Home Improvement", 0, 4.5);
    expect(ghostTown.nichePatternType).toBe("Ghost Town");

    const garbageMonopoly = generateProductionBlueprint("flimsy organizer", 24.99, "organizer", "Home & Kitchen", 3, 3.8);
    expect(garbageMonopoly.nichePatternType).toBe("Garbage Monopoly");
  });

  it("initializes AutoPilot Hunter session with safe probes from taxonomy crawler", () => {
    const session = new AutoPilotHunterSession({
      marketplace: "US",
      category: "Kitchen & Dining",
      categoryAlias: "kitchen",
      durationMinutes: 1,
      probeIntervalMs: 1000,
      explorationStrategy: "category-roots",
      minGapPercent: 70,
      minSearchVolume: 800,
      targetPriceMin: 15,
      targetPriceMax: 85,
      soundAlerts: false,
      autoSaveGaps: false,
      stopAfterGapsFound: 5,
      customSeedPrefixes: []
    });

    const stats = session.getStats();
    expect(stats.status).toBe("idle");
  });
});
