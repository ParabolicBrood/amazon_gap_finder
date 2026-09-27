// tests/unit/csvImporterAdvanced.test.ts
import { describe, it, expect } from "vitest";
import { parseAndScoreCsvKeywordsAdvanced, detectSourceType, cleanCsvText, sanitizeNumericValue, parseCsvLine } from "../../src/services/csvImporterAdvanced";

describe("parseCsvLine fast-path and state-machine parser", () => {
  it("handles fast-path unquoted comma-delimited CSV lines with automatic trimming", () => {
    expect(parseCsvLine("silicone handle grip, 15000, 1200, 24.99")).toEqual([
      "silicone handle grip",
      "15000",
      "1200",
      "24.99"
    ]);
    expect(parseCsvLine("a,b,c")).toEqual(["a", "b", "c"]);
    expect(parseCsvLine("  keyword  ,  100  ,  200  ")).toEqual(["keyword", "100", "200"]);
    expect(parseCsvLine("single_token")).toEqual(["single_token"]);
    expect(parseCsvLine("a,,c")).toEqual(["a", "", "c"]);
  });

  it("handles state-machine parser with double quotes and embedded commas", () => {
    expect(parseCsvLine('"silicone, handle grip", "15,000", 1200, 24.99')).toEqual([
      "silicone, handle grip",
      "15,000",
      "1200",
      "24.99"
    ]);
    expect(parseCsvLine('100, "quoted text, with comma", 300')).toEqual([
      "100",
      "quoted text, with comma",
      "300"
    ]);
  });

  it("handles single quotes and tab-delimited CSV inputs", () => {
    expect(parseCsvLine("'ergonomic, sleeve'\t10000\t'35.00'")).toEqual([
      "ergonomic, sleeve",
      "10000",
      "35.00"
    ]);
    expect(parseCsvLine("col1\tcol2\tcol3")).toEqual([
      "col1",
      "col2",
      "col3"
    ]);
  });

  it("handles edge cases including empty quotes, unclosed quotes, and leading/trailing delimiters", () => {
    expect(parseCsvLine('"", "  ", "value"')).toEqual(["", "", "value"]);
    expect(parseCsvLine('val1, "unclosed quote string, 123')).toEqual(["val1", "unclosed quote string, 123"]);
    expect(parseCsvLine(',val1,val2,')).toEqual(["", "val1", "val2", ""]);
  });
});

describe("Production CSV Ingestion & Provenance Engine Tests", () => {
  
  it("detects source types accurately from header strings", () => {
    expect(detectSourceType("Keyword Phrase,Search Volume,Cerebro IQ Score,CPR")).toBe("Helium 10 Cerebro");
    expect(detectSourceType("Keyword Phrase,Search Volume,Search Volume (Exact),Competing Products,Title Density,CPR")).toBe("Helium 10 Cerebro");
    expect(detectSourceType("Department,Search Frequency Rank,Query,Click Share")).toBe("Amazon Seller Report");
    expect(detectSourceType("Search Term,Search Frequency Rank (SFR),#1 Clicked ASIN,#1 Click Share,#1 Conversion Share")).toBe("Amazon Seller Report");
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

  it("handles Helium 10 Cerebro/BlackBox dynamic header mapping and dirty inputs", () => {
    const h10Csv = `Keyword Phrase,Search Volume,Search Volume (Exact),Competing Products,Title Density,CPR
"silicone handle grip","$15,000","15,000",3,1,12
"ergonomic tool sleeve","$8,500","8,500",2,2,8
"x",0,0,0,0,0`;

    const result = parseAndScoreCsvKeywordsAdvanced(h10Csv, "h10_export.csv");

    expect(result.summary.sourceType).toBe("Helium 10 Cerebro");
    expect(result.summary.acceptedCount).toBe(2);
    expect(result.rows[0].competingProducts).toBe(3);
    expect(result.rows[0].titleDensity).toBe(1);
    expect(result.rows[0].cpr).toBe(12);
    expect(result.rows[0].volume).toBe(15000);
  });

  it("handles Amazon Brand Analytics (ABA) dynamic header mapping and percentage values", () => {
    const abaCsv = `Search Term,Search Frequency Rank (SFR),#1 Clicked ASIN,#1 Click Share,#1 Conversion Share
"silicone handle grip",120,B08N5WRWNW,3.4%,12.5%
"ergonomic tool sleeve",450,B07X8YZ123,1.8%,8.2%`;

    const result = parseAndScoreCsvKeywordsAdvanced(abaCsv, "aba_report.csv");

    expect(result.summary.sourceType).toBe("Amazon Seller Report");
    expect(result.summary.acceptedCount).toBe(2);
    expect(result.rows[0].sfr).toBe(120);
    expect(result.rows[0].topClickedAsin).toBe("B08N5WRWNW");
    expect(result.rows[0].topClickShare).toBe(3.4);
    expect(result.rows[0].topConvShare).toBe(12.5);
  });

  it("automatically detects and strips UTF-8 and UTF-16 BOM encodings and cleans dirty strings", () => {
    const utf8BomCsv = "\uFEFFKeyword Phrase,Search Volume\n\"silicone handle grip\",\"$120,000\"\n";
    const utf16BomCsv = "\uFFFEKeyword Phrase\0,\0Search Volume\0\n\0\"ergonomic tool sleeve\"\0,\0\"$50,000\"\0\n\0";

    const res1 = parseAndScoreCsvKeywordsAdvanced(utf8BomCsv, "utf8.csv");
    expect(res1.summary.acceptedCount).toBe(1);
    expect(res1.rows[0].keyword).toBe("silicone handle grip");
    expect(res1.rows[0].volume).toBe(120000);

    const res2 = parseAndScoreCsvKeywordsAdvanced(utf16BomCsv, "utf16.csv");
    expect(res2.summary.acceptedCount).toBe(1);
    expect(res2.rows[0].keyword).toBe("ergonomic tool sleeve");
    expect(res2.rows[0].volume).toBe(50000);
  });

  it("sanitizes dirty numeric input strings with currency, commas, and percentage signs", () => {
    expect(sanitizeNumericValue("$120,000")).toBe(120000);
    expect(sanitizeNumericValue("€15,400.50")).toBe(15400.50);
    expect(sanitizeNumericValue(" £8,900 ")).toBe(8900);
    expect(sanitizeNumericValue(" 12.5% ")).toBe(12.5);
    expect(sanitizeNumericValue("-")).toBeUndefined();
    expect(sanitizeNumericValue("")).toBeUndefined();
  });

  it("detects duplicate data within CSV file and against existing items map", () => {
    const csvData = `Keyword Phrase,Search Volume
"matcha whisk",12000
"matcha whisk",12000
"bamboo scoop",5000`;

    const existingMap = new Map<string, { keyword: string }>();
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

  it("gracefully handles malformed CSV rows, missing columns, and empty files", () => {
    const emptyResult = parseAndScoreCsvKeywordsAdvanced("", "empty.csv");
    expect(emptyResult.summary.totalRowsParsed).toBe(0);
    expect(emptyResult.summary.acceptedCount).toBe(0);
    expect(emptyResult.rows).toEqual([]);
    expect(emptyResult.results).toEqual([]);

    const malformedCsv = `Keyword Phrase,Search Volume,Competing Products
,,
"a",100,2
"valid long keyword phrase",,5
"another valid phrase",$45,000,10`;

    const malformedResult = parseAndScoreCsvKeywordsAdvanced(malformedCsv, "malformed.csv");
    expect(malformedResult.summary.acceptedCount).toBe(2); // "valid long keyword phrase", "another valid phrase"
    expect(malformedResult.summary.invalidCount).toBe(1); // "a" (< 2 chars)
  });

  it("neutralizes Formula Injection, XSS tags, prototype keys, and malformed ASINs", () => {
    const maliciousCsv = `Search Term,Search Frequency Rank (SFR),#1 Clicked ASIN,__proto__
"=cmd|' /C calc'!A0",1500,B08N5WRWNW,danger
"=HYPERLINK(""http://evil.com"")",2500,INVALID_ASIN_123,danger
"<script>alert('XSS')</script>organic matcha",3500,B07X8YZ123,danger`;

    const result = parseAndScoreCsvKeywordsAdvanced(maliciousCsv, "malicious.csv");

    // Verify formula injection prefixes/DDE tokens were stripped and prepended with single quote or cleaned
    expect(result.rows[0].keyword).not.toContain("=cmd|");
    expect(result.rows[0].keyword.startsWith("'")).toBe(true);

    expect(result.rows[1].keyword).not.toContain("HYPERLINK");
    expect(result.rows[1].topClickedAsin).toBeUndefined(); // INVALID_ASIN_123 rejected

    // Verify XSS script tags stripped
    expect(result.rows[2].keyword).not.toContain("<script>");
    expect(result.rows[2].keyword).toContain("organic matcha");
    expect(result.rows[2].topClickedAsin).toBe("B07X8YZ123");
  });

});
