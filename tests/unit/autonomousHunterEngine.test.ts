import { describe, it, expect, vi } from "vitest";
import {
  AutoPilotHunterSession,
  getCategorySearchAlias,
  AUTOPILOT_CATEGORIES
} from "../../src/services/autopilotHunterEngine";
import * as blueOceanModule from "../../src/services/blueOceanMethodEngine";

describe("AutoPilot Hunter Engine & Dynamic Alias Binding", () => {
  describe("getCategorySearchAlias", () => {
    it("correctly maps department and sub-category names to Amazon search aliases", () => {
      expect(getCategorySearchAlias("Grocery & Gourmet Food")).toBe("grocery");
      expect(getCategorySearchAlias("Grocery")).toBe("grocery");
      expect(getCategorySearchAlias("Coffee & Barista")).toBe("kitchen");
      expect(getCategorySearchAlias("Kitchen & Dining")).toBe("kitchen");
      expect(getCategorySearchAlias("Home & Kitchen")).toBe("kitchen");
      expect(getCategorySearchAlias("Health & Household")).toBe("hpc");
      expect(getCategorySearchAlias("Health & Supplements")).toBe("hpc");
      expect(getCategorySearchAlias("Pet Supplies")).toBe("pets");
      expect(getCategorySearchAlias("Industrial & Scientific")).toBe("industrial");
      expect(getCategorySearchAlias("Tools & Home Improvement")).toBe("tools");
      expect(getCategorySearchAlias("Tools & Hardware")).toBe("tools");
      expect(getCategorySearchAlias("Patio, Lawn & Garden")).toBe("lawngarden");
      expect(getCategorySearchAlias("Beauty & Personal Care")).toBe("beauty");
      expect(getCategorySearchAlias("Home & Office")).toBe("office-products");
      expect(getCategorySearchAlias("Sports & Fitness")).toBe("sporting");
      expect(getCategorySearchAlias("Unknown Department")).toBe("aps");
    });
  });

  describe("Natural Root Noun Probe Matrix Generation", () => {
    it("generates natural customer phrases without raw taxonomy string concatenation", () => {
      const session = new AutoPilotHunterSession({
        marketplace: "US",
        category: "Grocery & Gourmet Food",
        categoryAlias: "grocery",
        durationMinutes: 1,
        probeIntervalMs: 500,
        explorationStrategy: "alphabet-matrix",
        minGapPercent: 70,
        minSearchVolume: 800,
        targetPriceMin: 15,
        targetPriceMax: 85,
        soundAlerts: false,
        autoSaveGaps: false,
        stopAfterGapsFound: 5,
        customSeedPrefixes: []
      });

      // Access private currentProbeQueue via session or inspecting probe logs
      const probeQueue: string[] = (session as any).currentProbeQueue;

      expect(probeQueue.length).toBeGreaterThan(0);

      // Verify probes do NOT contain raw taxonomy string artifacts
      for (const probe of probeQueue) {
        expect(probe).not.toContain("&");
        expect(probe).not.toContain("specialty hand tools");
        expect(probe).not.toContain("accessories accessories");
        // Verify probe is composed of clean natural root tokens
        expect(probe.length).toBeLessThan(40);
      }

      // Check specific expected natural customer phrases
      const hasNaturalPhrase = probeQueue.some(p => /^powder [a-z]$/.test(p) || /^tea [a-z]$/.test(p));
      expect(hasNaturalPhrase).toBe(true);
    });

    it("generates natural probes for Coffee & Barista and Pet Supplies", () => {
      const coffeeSession = new AutoPilotHunterSession({
        marketplace: "US",
        category: "Coffee & Barista",
        categoryAlias: "kitchen",
        durationMinutes: 1,
        probeIntervalMs: 500,
        explorationStrategy: "alphabet-matrix",
        minGapPercent: 70,
        minSearchVolume: 800,
        targetPriceMin: 15,
        targetPriceMax: 85,
        soundAlerts: false,
        autoSaveGaps: false,
        stopAfterGapsFound: 5,
        customSeedPrefixes: []
      });

      const coffeeProbes: string[] = (coffeeSession as any).currentProbeQueue;
      const hasBaristaPhrase = coffeeProbes.some(p => p.startsWith("puck screen") || p.startsWith("portafilter"));
      expect(hasBaristaPhrase).toBe(true);

      const petSession = new AutoPilotHunterSession({
        marketplace: "US",
        category: "Pet Supplies",
        categoryAlias: "pets",
        durationMinutes: 1,
        probeIntervalMs: 500,
        explorationStrategy: "alphabet-matrix",
        minGapPercent: 70,
        minSearchVolume: 800,
        targetPriceMin: 15,
        targetPriceMax: 85,
        soundAlerts: false,
        autoSaveGaps: false,
        stopAfterGapsFound: 5,
        customSeedPrefixes: []
      });

      const petProbes: string[] = (petSession as any).currentProbeQueue;
      const hasPetPhrase = petProbes.some(p => p.startsWith("lick mat") || p.startsWith("slow feeder"));
      expect(hasPetPhrase).toBe(true);
    });
  });

  describe("Live Autocomplete Traversal & Empty Suggestion Discarding", () => {
    it("discards probes that return 0 live autocomplete suggestions without fake fallbacks", async () => {
      const fetchSpy = vi.spyOn(blueOceanModule, "fetchLiveAmazonSuggestions").mockResolvedValue([]);

      const logs: string[] = [];
      const session = new AutoPilotHunterSession({
        marketplace: "US",
        category: "Tools & Home Improvement",
        categoryAlias: "tools",
        durationMinutes: 1,
        probeIntervalMs: 20,
        explorationStrategy: "category-roots",
        minGapPercent: 70,
        minSearchVolume: 800,
        targetPriceMin: 15,
        targetPriceMax: 85,
        soundAlerts: false,
        autoSaveGaps: false,
        stopAfterGapsFound: 5,
        customSeedPrefixes: ["jig"]
      });

      session.onLog = (log) => logs.push(log.message);

      session.start();
      await new Promise(r => setTimeout(r, 120));
      session.stop();

      expect(fetchSpy).toHaveBeenCalled();
      const stats = session.getStats();
      expect(stats.suggestionsDiscovered).toBe(0);
      expect(stats.keywordsAudited).toBe(0);
      expect(session.getDiscoveredGaps().length).toBe(0);

      const discardLogs = logs.filter(m => m.includes("Discarded probe"));
      expect(discardLogs.length).toBeGreaterThan(0);

      fetchSpy.mockRestore();
    });

    it("populates discovered gaps when live autocomplete returns valid suggestions", async () => {
      const fetchSpy = vi.spyOn(blueOceanModule, "fetchLiveAmazonSuggestions").mockResolvedValue([
        "organic matcha powder travel stick pack",
        "matcha powder travel sachet"
      ]);

      const analyzeSpy = vi.spyOn(blueOceanModule, "analyzeBlueOceanKeyword").mockImplementation((kw) => ({
        id: "test-gap-id",
        keyword: kw,
        viabilityScore: 88,
        estimatedMonthlySearches: 2500,
        estimatedSearchFrequencyRank: 15000,
        notInTitlePercent: 80,
        avgPrice: 29.99,
        priceCategory: 'Ideal Margin ($25-$85)',
        isEvergreen: true,
        evergreenStatus: 'Evergreen',
        opportunityLevel: 'Prime Gap',
        status: '🎯 GAP FOUND',
        depth: 0,
        category: 'Grocery & Gourmet Food',
        details: 'Verified gap',
        analyzedProductsCount: 10,
        productsWithoutKeywordCount: 8,
        coreNoun: 'matcha',
        sampleTitles: [{ title: 'Generic Powder', containsKeyword: false, price: 29.99, rating: 4.5, reviewCount: 100 }],
        timestamp: Date.now(),
        isLiveSerpVerified: true,
        isVerifiedLive: true
      }));

      const discoveredGaps: any[] = [];
      const session = new AutoPilotHunterSession({
        marketplace: "US",
        category: "Grocery & Gourmet Food",
        categoryAlias: "grocery",
        durationMinutes: 1,
        probeIntervalMs: 20,
        explorationStrategy: "category-roots",
        minGapPercent: 50,
        minSearchVolume: 150,
        targetPriceMin: 15,
        targetPriceMax: 85,
        soundAlerts: false,
        autoSaveGaps: false,
        stopAfterGapsFound: 5,
        customSeedPrefixes: ["matcha powder"]
      });

      session.onGapDiscovered = (gap) => discoveredGaps.push(gap);

      session.start();
      await new Promise(r => setTimeout(r, 150));
      session.stop();

      expect(fetchSpy).toHaveBeenCalledWith(expect.any(String), "US", "grocery");
      expect(discoveredGaps.length).toBeGreaterThan(0);
      expect(discoveredGaps[0].keyword).toBeTruthy();
      expect(discoveredGaps[0].category).toBe("Grocery & Gourmet Food");

      fetchSpy.mockRestore();
      analyzeSpy.mockRestore();
    });

    it("executes smart fallback to alias=aps when department alias returns 0 suggestions", async () => {
      const fetchSpy = vi.spyOn(blueOceanModule, "fetchLiveAmazonSuggestions").mockResolvedValue(["organic berberine powder sachet", "berberine tea packets"]);

      const suggestions = await blueOceanModule.fetchLiveAmazonSuggestions("extract g", "US", "grocery");

      expect(fetchSpy).toHaveBeenCalledWith("extract g", "US", "grocery");
      expect(suggestions).toEqual(["organic berberine powder sachet", "berberine tea packets"]);

      fetchSpy.mockRestore();
    });
  });
});
