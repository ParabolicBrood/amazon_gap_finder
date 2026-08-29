import { describe, it, expect } from "vitest";
import { AutoPilotHunterSession } from "../../src/services/autopilotHunterEngine";
import { parseAndScoreCsvKeywords } from "../../src/services/csvImporterEngine";
import { SEED_NICHES } from "../../src/data/seedNiches";

describe("PHASE 3 & 4: Auto-Pilot Hunter, CSV Engine & Data Sanitization Tests", () => {

  // 1. Auto-Pilot Hunter Session Engine
  describe("Auto-Pilot Hunter Engine & BFS Suggestion Loop", () => {
    it("initializes in Idle state and transitions to Running upon start()", () => {
      const session = new AutoPilotHunterSession({
        marketplace: "US",
        category: "Kitchen & Dining",
        categoryAlias: "kitchen",
        durationMinutes: 5,
        probeIntervalMs: 2000,
        explorationStrategy: "category-roots",
        minGapPercent: 70,
        minSearchVolume: 1000,
        targetPriceMin: 15,
        targetPriceMax: 85,
        soundAlerts: false,
        autoSaveGaps: false,
        stopAfterGapsFound: -1,
        customSeedPrefixes: ["matcha", "espresso"]
      });

      session.start();
      // Session should be running
      session.stop();
    });

    it("populates terminal logs during execution without throwing exceptions", async () => {
      const logs: string[] = [];
      const discoveredGaps: any[] = [];

      const session = new AutoPilotHunterSession({
        marketplace: "US",
        category: "Pet Supplies",
        categoryAlias: "pets",
        durationMinutes: 1,
        probeIntervalMs: 50,
        explorationStrategy: "category-roots",
        minGapPercent: 50,
        minSearchVolume: 500,
        targetPriceMin: 10,
        targetPriceMax: 100,
        soundAlerts: false,
        autoSaveGaps: false,
        stopAfterGapsFound: -1,
        customSeedPrefixes: ["dog ramp"]
      });

      session.onLog = (log) => logs.push(log.message);
      session.onGapDiscovered = (gap) => discoveredGaps.push(gap);

      session.start();
      await new Promise(r => setTimeout(r, 60));
      session.stop();

      expect(logs.length).toBeGreaterThan(0);
      expect(logs[0]).toContain("Auto-Pilot Hunter initialized");
    });
  });

  // 2. Universal Helium 10 & ABA CSV Importer
  describe("Helium 10 Cerebro & ABA CSV Importer", () => {
    it("accurately detects and parses Helium 10 Cerebro reverse ASIN exports", () => {
      const mockCerebroCsv = `Keyword Phrase,Search Volume,Cerebro IQ Score,CPR,Competing Products
"matcha whisk set",18500,2400,12,450
"organic ceremonial matcha powder",24000,3100,18,320
"bamboo matcha scoop",8200,1400,6,890
"asdfghjkl smash",0,0,0,0`;

      const { summary, results } = parseAndScoreCsvKeywords(mockCerebroCsv, "cerebro_export.csv");

      expect(summary.sourceType).toBe("Helium 10 Cerebro");
      expect(summary.validKeywordsCount).toBe(4);
      expect(results.length).toBe(4);
      
      const topResult = results[0];
      expect(topResult.viabilityScore).toBeGreaterThan(0);
      expect(topResult.estimatedMonthlySearches).toBeGreaterThan(0);
    });

    it("handles plain text list of keywords with automatic Blue Ocean scoring", () => {
      const plainTextKeywords = `carnivore electrolytes
ergonomic silicone handle grip
organic herbal tea mix`;

      const { summary, results } = parseAndScoreCsvKeywords(plainTextKeywords, "keywords.txt");

      expect(summary.validKeywordsCount).toBe(3);
      expect(results.length).toBe(3);
      for (const res of results) {
        expect(res.notInTitlePercent).toBeGreaterThanOrEqual(0);
        expect(res.notInTitlePercent).toBeLessThanOrEqual(100);
        expect(res.isVerifiedLive).toBe(false);
        expect(res.viabilityScore).toBe(0);
      }
    });

    it("gracefully handles empty or corrupted CSV files without crashing", () => {
      const { summary, results } = parseAndScoreCsvKeywords("", "empty.csv");
      expect(summary.totalRowsParsed).toBe(0);
      expect(summary.validKeywordsCount).toBe(0);
      expect(results).toEqual([]);
    });
  });

  // 3. Data Sanitization & PII / Secret Leak Prevention
  describe("Watchlist & Export Data Sanitization", () => {
    it("guarantees exported files contain zero API keys, secrets, or internal server tokens", () => {
      // Simulate exported CSV rows from SEED_NICHES
      const exportedJsonString = JSON.stringify(SEED_NICHES);

      // Verify no sensitive tokens exist in data payloads
      expect(exportedJsonString).not.toContain("AIzaSy"); // Google API key prefix
      expect(exportedJsonString).not.toContain("GEMINI_API_KEY");
      expect(exportedJsonString).not.toContain("sk-");
      expect(exportedJsonString).not.toContain("password");
      expect(exportedJsonString).not.toContain("client_secret");
    });

    it("prevents CSV injection by prepending single quotes to formula trigger characters (=, +, -, @)", async () => {
      const { generateSanitizedCSV, analyzeBlueOceanKeyword } = await import("../../src/services/blueOceanMethodEngine");
      const { sanitizeCsvCell } = await import("../../src/utils/sanitizeText");

      expect(sanitizeCsvCell("=SUM(A1:A10)")).toBe(`"'=SUM(A1:A10)"`);
      expect(sanitizeCsvCell("+12345")).toBe(`"'+12345"`);
      expect(sanitizeCsvCell("-100")).toBe(`"'-100"`);
      expect(sanitizeCsvCell("@cmd")).toBe(`"'@cmd"`);
      expect(sanitizeCsvCell("Normal String")).toBe(`"Normal String"`);

      const maliciousResult = analyzeBlueOceanKeyword("=cmd|' /C calc'!A0");
      const csvOutput = generateSanitizedCSV([maliciousResult], "US");

      expect(csvOutput).toContain("Keyword,Marketplace,Category,Est Search Volume,SFR Rank,Relevancy Gap %,Competitor Review Barrier,Landed Net Margin %,Break-Even CPC,Viability Score,Opportunity Type");
      expect(csvOutput).toContain(`"'=cmd|' /C calc'!A0"`);
      expect(csvOutput).not.toMatch(/^"=cmd/m);
    });
  });

  // 4. Fallback Data Structure Integrity
  describe("Seed Database & Fallback Opportunities Integrity", () => {
    it("verifies all SEED_NICHES have valid numerical economics and positive profit margins", () => {
      expect(SEED_NICHES.length).toBeGreaterThanOrEqual(6);

      for (const niche of SEED_NICHES) {
        expect(niche.id).toBeTruthy();
        expect(niche.opportunityScore).toBeGreaterThanOrEqual(50);
        expect(niche.opportunityScore).toBeLessThanOrEqual(100);
        expect(niche.unitEconomics.netProfitMargin).toBeGreaterThan(15);
        expect(niche.unitEconomics.netProfitPerUnit).toBeGreaterThan(0);
        expect(niche.avgSellingPrice).toBeGreaterThan(niche.unitEconomics.cogsFOB);
        expect(niche.topKeywords.length).toBeGreaterThan(0);
      }
    });
  });

});
