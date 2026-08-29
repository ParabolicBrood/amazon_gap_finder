import { describe, it, expect, vi } from "vitest";
import { AutoPilotHunterSession } from "../../src/services/autopilotHunterEngine";
import { extractDepartmentSeedLeads, DEFAULT_AMAZON_TAXONOMY } from "../../src/services/amazonTaxonomyCrawler";
import * as blueOceanEngine from "../../src/services/blueOceanMethodEngine";

describe("Auto-Pilot Hunter Seed Leads & Format Focus Controls", () => {
  it("prioritizes user-specified seed leads in probe queue initialization", () => {
    const seedLeads = ["powder", "tea", "extract"];
    const session = new AutoPilotHunterSession({
      marketplace: "US",
      category: "Grocery & Gourmet Food",
      categoryAlias: "grocery",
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
      customSeedPrefixes: [],
      seedLeads,
      strictSeedFiltering: false
    });

    const logs: string[] = [];
    session.onLog = (log) => logs.push(log.message);

    session.start();

    // Check system log contains seed leads active info
    const seedLog = logs.find(l => l.includes("Seed Leads Active"));
    expect(seedLog).toBeDefined();
    expect(seedLog).toContain("powder, tea, extract");

    session.stop();
  });

  it("attaches strategy prefixes/suffixes to seed leads for alphabet-matrix strategy", () => {
    const seedLeads = ["berberine"];
    const session = new AutoPilotHunterSession({
      marketplace: "US",
      category: "Health & Household",
      categoryAlias: "hpc",
      durationMinutes: 1,
      probeIntervalMs: 1000,
      explorationStrategy: "alphabet-matrix",
      minGapPercent: 70,
      minSearchVolume: 800,
      targetPriceMin: 15,
      targetPriceMax: 85,
      soundAlerts: false,
      autoSaveGaps: false,
      stopAfterGapsFound: 5,
      customSeedPrefixes: [],
      seedLeads,
      strictSeedFiltering: false
    });

    const probedKeywords: string[] = [];
    session.onLog = (log) => {
      if (log.type === "probe" && log.keyword) {
        probedKeywords.push(log.keyword);
      }
    };

    session.start();
    session.stop();

    // Alphabet matrix probes should attach prefixes and suffixes to "berberine"
    expect(probedKeywords.length).toBeGreaterThan(0);
    const hasSeedMatch = probedKeywords.some(p => p.includes("berberine"));
    expect(hasSeedMatch).toBe(true);
  });

  it("enforces strict seed filtering when strictSeedFiltering is true", async () => {
    vi.spyOn(blueOceanEngine, "fetchLiveAmazonSuggestions").mockImplementation(async (query) => {
      return [
        `${query} berberine powder`,
        `${query} 1200mg capsules`,
        `random untargeted widget for ${query}`,
        `unrelated gadget`
      ];
    });

    const logs: string[] = [];
    const session = new AutoPilotHunterSession({
      marketplace: "US",
      category: "Health & Household",
      categoryAlias: "hpc",
      durationMinutes: 1,
      probeIntervalMs: 10,
      explorationStrategy: "category-roots",
      minGapPercent: 50,
      minSearchVolume: 100,
      targetPriceMin: 10,
      targetPriceMax: 100,
      soundAlerts: false,
      autoSaveGaps: false,
      stopAfterGapsFound: 5,
      customSeedPrefixes: [],
      seedLeads: ["berberine"],
      strictSeedFiltering: true
    });

    session.onLog = (log) => logs.push(log.message);

    session.start();
    await new Promise(r => setTimeout(r, 150));
    session.stop();

    vi.restoreAllMocks();

    // Verification: untargeted suggestions ("unrelated gadget") without "berberine" should be skipped under strict mode
    const skippedLog = logs.find(l => l.includes("Skipped") && l.includes("Strict Mode"));
    expect(skippedLog).toBeDefined();
  });

  it("falls back to default category roots when seedLeads is empty or undefined", () => {
    const session = new AutoPilotHunterSession({
      marketplace: "US",
      category: "Pet Supplies",
      categoryAlias: "pets",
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

    const logs: string[] = [];
    session.onLog = (log) => logs.push(log.message);

    session.start();

    // No "Seed Leads Active" log when seedLeads is not passed
    const seedLog = logs.find(l => l.includes("Seed Leads Active"));
    expect(seedLog).toBeUndefined();

    session.stop();
  });

  it("extracts subcategory keywords as seed leads from department nodes", () => {
    const groceryDepartment = DEFAULT_AMAZON_TAXONOMY.find(d => d.departmentId === "grocery");
    expect(groceryDepartment).toBeDefined();

    const seeds = extractDepartmentSeedLeads(groceryDepartment!);
    expect(seeds.length).toBeGreaterThan(0);
    expect(seeds).toContain("beverages");
    expect(seeds).toContain("herbal teas");
  });
});
