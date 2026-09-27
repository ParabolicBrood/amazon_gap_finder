// tests/unit/csvImporterAdvanced.test.ts
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { parseAndScoreCsvKeywordsAdvanced, detectSourceType, cleanCsvText, sanitizeNumericValue, getSavedImportProfiles, saveImportProfile, ImportProfile } from "../../src/services/csvImporterAdvanced";

// Ensure localStorage is available in Node/Bun test environments
const storageMap = new Map<string, string>();
const mockLocalStorage = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, val: string) => storageMap.set(key, val),
  removeItem: (key: string) => storageMap.delete(key),
  clear: () => storageMap.clear(),
  length: 0,
  key: (_index: number) => null,
};

if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = mockLocalStorage;
}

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

  describe("saveImportProfile & getSavedImportProfiles Tests", () => {
    beforeEach(() => {
      localStorage.clear();
      vi.restoreAllMocks();
    });

    afterEach(() => {
      localStorage.clear();
      vi.restoreAllMocks();
    });

    it("returns default import profiles when localStorage is empty", () => {
      const profiles = getSavedImportProfiles();
      expect(profiles.length).toBeGreaterThanOrEqual(2);
      expect(profiles.some(p => p.id === "default-h10")).toBe(true);
      expect(profiles.some(p => p.id === "default-aba")).toBe(true);
    });

    it("saves a new import profile and persists it to localStorage", () => {
      const newProfile: ImportProfile = {
        id: "custom-profile-1",
        name: "My Custom Export Profile",
        sourceType: "Generic Keyword CSV / Plain Text",
        mapping: {
          keywordCol: 1,
          volumeCol: 2,
          sfrCol: -1,
          clicksCol: -1,
          convRateCol: -1,
          priceCol: -1
        },
        updatedAt: Date.now()
      };

      saveImportProfile(newProfile);

      const profiles = getSavedImportProfiles();
      expect(profiles.some(p => p.id === "custom-profile-1")).toBe(true);
      const saved = profiles.find(p => p.id === "custom-profile-1");
      expect(saved?.name).toBe("My Custom Export Profile");
      expect(saved?.mapping.keywordCol).toBe(1);
    });

    it("updates an existing import profile when profile id already exists", () => {
      const initialProfile: ImportProfile = {
        id: "custom-profile-update",
        name: "Initial Profile Name",
        sourceType: "Jungle Scout",
        mapping: {
          keywordCol: 0,
          volumeCol: 1,
          sfrCol: -1,
          clicksCol: -1,
          convRateCol: -1,
          priceCol: -1
        },
        updatedAt: 1000000
      };

      saveImportProfile(initialProfile);

      const updatedProfile: ImportProfile = {
        ...initialProfile,
        name: "Updated Profile Name",
        mapping: {
          ...initialProfile.mapping,
          keywordCol: 2
        },
        updatedAt: 2000000
      };

      saveImportProfile(updatedProfile);

      const profiles = getSavedImportProfiles();
      const matchingProfiles = profiles.filter(p => p.id === "custom-profile-update");
      expect(matchingProfiles.length).toBe(1);
      expect(matchingProfiles[0].name).toBe("Updated Profile Name");
      expect(matchingProfiles[0].mapping.keywordCol).toBe(2);
      expect(matchingProfiles[0].updatedAt).toBe(2000000);
    });

    it("gracefully handles localStorage.getItem errors and returns default profiles", () => {
      const spyGetItem = vi.spyOn(localStorage, "getItem").mockImplementation(() => {
        throw new Error("SecurityError: Access is denied");
      });

      const profiles = getSavedImportProfiles();
      expect(spyGetItem).toHaveBeenCalled();
      expect(profiles.length).toBeGreaterThanOrEqual(2);
      expect(profiles.some(p => p.id === "default-h10")).toBe(true);
    });

    it("gracefully handles localStorage.setItem errors without throwing", () => {
      const spySetItem = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
        throw new Error("QuotaExceededError: Storage quota exceeded");
      });

      const newProfile: ImportProfile = {
        id: "quota-test-profile",
        name: "Quota Test Profile",
        sourceType: "Helium 10 Magnet",
        mapping: {
          keywordCol: 0,
          volumeCol: 1,
          sfrCol: -1,
          clicksCol: -1,
          convRateCol: -1,
          priceCol: -1
        },
        updatedAt: Date.now()
      };

      expect(() => saveImportProfile(newProfile)).not.toThrow();
      expect(spySetItem).toHaveBeenCalled();
    });
  });

});
