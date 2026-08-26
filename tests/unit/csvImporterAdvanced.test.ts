// tests/unit/csvImporterAdvanced.test.ts
import { describe, it, expect } from "vitest";
import { parseAndScoreCsvKeywordsAdvanced, detectSourceType } from "../../src/services/csvImporterEngine";

describe("Production CSV Ingestion & Provenance Engine Tests", () => {
  
  it("detects source types accurately from header strings", () => {
    expect(detectSourceType("Keyword Phrase,Search Volume,Cerebro IQ Score,CPR")).toBe("Helium 10 Cerebro");
    expect(detectSourceType("Department,Search Frequency Rank,Query,Click Share")).toBe("Amazon Seller Report");
    expect(detectSourceType("Search Term,Impressions,Clicks,ACOS")).toBe("Advertising Search-Term Export");
    expect(detectSourceType("random column,another column")).toBe("Generic Keyword CSV / Plain Text");
  });

  it("handles varied headers, malformed quotes, and calculates valid scores", () => {
    const csvData = `Keyword Phrase,Search Volume,Search Frequency Rank,Avg Price
"silicone handle grip",15000,1200,24.99
"ergonomic tool sleeve",8500,3400,19.50
"x",0,0,0
,1000,500,10.00`; // "x" (< 2 chars) and empty keyword should be marked invalid

    const result = parseAndScoreCsvKeywordsAdvanced(csvData, "test_varied.csv");

    expect(result.summary.totalRowsParsed).toBe(4);
    expect(result.summary.acceptedCount).toBe(2); // silicone handle grip, ergonomic tool sleeve
    expect(result.summary.invalidCount).toBe(2); // "x", empty keyword
    expect(result.results.length).toBe(2);
    expect(result.results[0].viabilityScore).toBeGreaterThan(0);
    expect(result.results[0].searchVolumeEvidence?.confidence).toBe("Verified High");
  });

  it("detects duplicate data within CSV file and against existing items map", () => {
    const csvData = `Keyword Phrase,Search Volume
"matcha whisk",12000
"matcha whisk",12000
"bamboo scoop",5000`;

    const existingMap = new Map<string, any>();
    existingMap.set("bamboo scoop", { keyword: "bamboo scoop" });

    const result = parseAndScoreCsvKeywordsAdvanced(
      csvData, 
      "dupes.csv", 
      "Generic Keyword CSV / Plain Text", 
      undefined, 
      existingMap, 
      'merge'
    );

    expect(result.summary.duplicateCount).toBe(2); // One intra-file duplicate, one existing item match
    expect(result.summary.acceptedCount).toBe(1); // Only unique new item ("matcha whisk")
  });

  it("gracefully handles empty files and returns clean zero summaries", () => {
    const result = parseAndScoreCsvKeywordsAdvanced("", "empty.csv");
    expect(result.summary.totalRowsParsed).toBe(0);
    expect(result.summary.acceptedCount).toBe(0);
    expect(result.rows).toEqual([]);
    expect(result.results).toEqual([]);
  });

});
