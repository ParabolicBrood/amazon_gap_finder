import { describe, it, expect } from "vitest";
import { runBFSRelevancyDiscovery, getOfflineAutocompleteSuggestions } from "../blueOceanMethodEngine";

describe("Blue Ocean Method Engine - BFS Relevancy Discovery Performance & Correctness", () => {
  it("processes seed keywords and suggestions correctly within maxKeywords limit", async () => {
    const seeds = ["espresso", "coffee", "matcha", "electrolytes"];
    const config = {
      maxDepth: 1,
      timerLimitSeconds: 10,
      maxKeywords: 20,
      minGapThreshold: 70,
      targetPriceMin: 15,
      targetPriceMax: 85,
      useProxy: false,
      marketplace: "US"
    };

    const results = await runBFSRelevancyDiscovery(seeds, config);
    expect(results.length).toBeGreaterThan(0);
    expect(results.length).toBeLessThanOrEqual(config.maxKeywords);

    // Check seed items are present
    const keywords = results.map(r => r.keyword);
    expect(keywords).toContain("espresso");
    expect(keywords).toContain("coffee");
  });

  it("benchmarks execution time for BFS search queue", async () => {
    const seeds = ["espresso", "coffee", "matcha", "electrolytes", "creatine", "turmeric", "collagen", "apigenin"];
    const config = {
      maxDepth: 1,
      timerLimitSeconds: 30,
      maxKeywords: 40,
      minGapThreshold: 70,
      targetPriceMin: 15,
      targetPriceMax: 85,
      useProxy: false,
      marketplace: "US"
    };

    const start = performance.now();
    const results = await runBFSRelevancyDiscovery(seeds, config);
    const durationMs = performance.now() - start;

    console.log(`[BENCHMARK] BFS Relevancy Discovery processed ${results.length} keywords in ${durationMs.toFixed(2)}ms (${(durationMs / results.length).toFixed(2)}ms/kw)`);

    expect(results.length).toBeGreaterThan(0);
  });
});
