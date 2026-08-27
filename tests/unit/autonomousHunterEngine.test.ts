import { describe, it, expect, vi } from "vitest";
import {
  AutoPilotHunterSession,
  getCategorySearchAlias,
  AUTOPILOT_CATEGORIES
} from "../../src/services/autopilotHunterEngine";
import * as blueOceanEngine from "../../src/services/blueOceanMethodEngine";

describe("Auto-Pilot Hunter Engine & Search Alias Mapping", () => {
  it("maps department names to official Amazon search alias parameters", () => {
    expect(getCategorySearchAlias("Grocery & Gourmet Food")).toBe("grocery");
    expect(getCategorySearchAlias("Health & Household")).toBe("hpc");
    expect(getCategorySearchAlias("Home & Kitchen")).toBe("kitchen");
    expect(getCategorySearchAlias("Coffee & Barista")).toBe("kitchen");
    expect(getCategorySearchAlias("Pet Supplies")).toBe("pets");
    expect(getCategorySearchAlias("Tools & Home Improvement")).toBe("tools");
    expect(getCategorySearchAlias("Industrial & Scientific")).toBe("industrial");
    expect(getCategorySearchAlias("Patio, Lawn & Garden")).toBe("garden");
    expect(getCategorySearchAlias("Beauty & Personal Care")).toBe("beauty");
  });

  it("populates natural product nouns for core departments", () => {
    const grocery = AUTOPILOT_CATEGORIES.find(c => c.name === "Grocery & Gourmet Food");
    expect(grocery).toBeDefined();
    expect(grocery?.sampleRoots).toContain("herbal tea");
    expect(grocery?.sampleRoots).toContain("single serve stick");

    const coffee = AUTOPILOT_CATEGORIES.find(c => c.name === "Coffee & Barista");
    expect(coffee).toBeDefined();
    expect(coffee?.sampleRoots).toContain("puck screen");
    expect(coffee?.sampleRoots).toContain("wdt tool");

    const pets = AUTOPILOT_CATEGORIES.find(c => c.name === "Pet Supplies");
    expect(pets).toBeDefined();
    expect(pets?.sampleRoots).toContain("lick mat");
    expect(pets?.sampleRoots).toContain("slow feeder bowl");
  });

  it("drops probe immediately when autocomplete returns 0 suggestions without fake fallback", async () => {
    const spySuggestions = vi.spyOn(blueOceanEngine, "fetchLiveAmazonSuggestions").mockResolvedValue([]);

    const session = new AutoPilotHunterSession({
      marketplace: "US",
      category: "Grocery & Gourmet Food",
      categoryAlias: "grocery",
      durationMinutes: 1,
      probeIntervalMs: 10,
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

    session.start();

    // Give the loop time to execute one probe
    await new Promise(r => setTimeout(r, 100));

    session.stop();

    const stats = session.getStats();
    expect(stats.probesSent).toBeGreaterThan(0);
    expect(stats.suggestionsDiscovered).toBe(0);
    expect(stats.keywordsAudited).toBe(0);
    expect(stats.gapsFound).toBe(0);
    expect(session.getDiscoveredGaps().length).toBe(0);

    spySuggestions.mockRestore();
  });
});
