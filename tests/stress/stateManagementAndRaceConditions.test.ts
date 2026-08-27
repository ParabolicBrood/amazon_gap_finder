import { describe, it, expect, vi } from "vitest";
import { parseAndScoreCsvKeywords } from "../../src/services/csvImporterEngine";
import { runBFSRelevancyDiscovery, analyzeBlueOceanKeyword } from "../../src/services/blueOceanMethodEngine";
import { BlueOceanKeywordResult } from "../../src/types";

describe("State Management, Persistence & Race Conditions", () => {
  describe("CSV Import vs. BFS Run Mutation", () => {
    it("should deduplicate and merge live BFS scan results without overwriting previously imported CSV records", async () => {
      // 1. Simulate CSV Import
      const csvContent = `Keyword,Search Volume,Avg Price
berberine powder,1500,34.00
espresso puck screen,4500,18.50`;

      const csvParsed = parseAndScoreCsvKeywords(csvContent);
      expect(csvParsed.results.length).toBe(2);

      const state: BlueOceanKeywordResult[] = csvParsed.results;
      const initialCount = state.length;
      expect(initialCount).toBe(2);

      // 2. Simulate Live BFS scan on a separate seed keyword
      const bfsResults = await runBFSRelevancyDiscovery(["hibiscus tea powder", "berberine powder"], {
        marketplace: "US",
        category: "All",
        maxDepth: 1,
        maxKeywords: 5,
        timerLimitSeconds: 5,
        minGapPercent: 50,
        minSearchVolume: 500,
        targetPriceMin: 15,
        targetPriceMax: 85,
        probeIntervalMs: 10
      });

      // 3. Deduplicate and merge into state
      const mergedMap = new Map<string, BlueOceanKeywordResult>();
      state.forEach(item => mergedMap.set(item.keyword.toLowerCase(), item));
      bfsResults.forEach(item => {
        if (!mergedMap.has(item.keyword.toLowerCase())) {
          mergedMap.set(item.keyword.toLowerCase(), item);
        }
      });

      const mergedState = Array.from(mergedMap.values());

      // Assert CSV records were preserved and new BFS items were merged cleanly
      expect(mergedState.some(item => item.keyword === "espresso puck screen")).toBe(true);
      expect(mergedState.some(item => item.keyword === "hibiscus tea powder")).toBe(true);
      expect(mergedState.length).toBeGreaterThanOrEqual(initialCount);
    });
  });

  describe("Network Latency & Unmount Handlers", () => {
    it("should handle rapid abort signals and unmounting without unhandled promise rejections", async () => {
      const controller = new AbortController();
      const signal = controller.signal;

      const fetchPromise = fetch("http://127.0.0.1:3000/api/amazon-autocomplete?q=berberine", { signal })
        .catch(err => {
          return { aborted: true, error: err.name };
        });

      // Immediately abort to simulate rapid route switching / modal unmount
      controller.abort();

      const res: any = await fetchPromise;
      expect(res.aborted).toBe(true);
      expect(["AbortError", "TypeError"]).toContain(res.error);
    });
  });
});
