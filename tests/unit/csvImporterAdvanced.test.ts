// tests/unit/csvImporterAdvanced.test.ts
import { describe, it, expect } from "vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  parseAndScoreCsvKeywordsAdvanced,
  detectSourceType,
  cleanCsvText,
  sanitizeNumericValue,
  getSavedImportProfiles,
  saveImportProfile,
  ImportProfile
} from "../../src/services/csvImporterAdvanced";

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

// Ensure localStorage mock is present in node test environment
const mockStorage: Record<string, string> = {};
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (key: string) => mockStorage[key] ?? null,
    setItem: (key: string, value: string) => { mockStorage[key] = value; },
    removeItem: (key: string) => { delete mockStorage[key]; },
    clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); }
  };
}

describe("Import Profiles Management (getSavedImportProfiles & saveImportProfile)", () => {
  const STORAGE_KEY = 'amazon_gap_finder_import_profiles_v1';

  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("returns default profiles when localStorage is empty or key is unset", () => {
    const profiles = getSavedImportProfiles();

    expect(profiles.length).toBe(2);
    expect(profiles[0].id).toBe('default-h10');
    expect(profiles[0].name).toBe('Default Helium 10 Cerebro / BlackBox');
    expect(profiles[0].sourceType).toBe('Helium 10 Cerebro');
    expect(profiles[1].id).toBe('default-aba');
    expect(profiles[1].name).toBe('Amazon Brand Analytics (ABA)');
    expect(profiles[1].sourceType).toBe('Amazon Seller Report');
  });

  it("retrieves and parses custom import profiles stored in localStorage", () => {
    const customProfiles: ImportProfile[] = [
      {
        id: 'custom-jungle-scout',
        name: 'My JS Custom Preset',
        sourceType: 'Jungle Scout',
        mapping: {
          keywordCol: 0,
          volumeCol: 2,
          sfrCol: -1,
          clicksCol: -1,
          convRateCol: -1,
          priceCol: 5
        },
        updatedAt: 1700000000000
      }
    ];

    localStorage.setItem(STORAGE_KEY, JSON.stringify(customProfiles));

    const profiles = getSavedImportProfiles();
    expect(profiles.length).toBe(1);
    expect(profiles[0].id).toBe('custom-jungle-scout');
    expect(profiles[0].name).toBe('My JS Custom Preset');
    expect(profiles[0].mapping.volumeCol).toBe(2);
  });

  it("gracefully falls back to default profiles when stored JSON is corrupted", () => {
    localStorage.setItem(STORAGE_KEY, "{ invalid json payload syntax ... ");

    const profiles = getSavedImportProfiles();
    expect(profiles.length).toBe(2);
    expect(profiles[0].id).toBe('default-h10');
    expect(profiles[1].id).toBe('default-aba');
  });

  it("neutralizes prototype pollution keys in stored localStorage profile JSON via safeJsonParse", () => {
    const maliciousPayload = `[
      {
        "id": "polluted-1",
        "name": "Polluted Profile",
        "sourceType": "Jungle Scout",
        "mapping": { "keywordCol": 0, "volumeCol": 1, "sfrCol": -1, "clicksCol": -1, "convRateCol": -1, "priceCol": -1 },
        "updatedAt": 1700000000000,
        "__proto__": { "polluted": true }
      }
    ]`;

    localStorage.setItem(STORAGE_KEY, maliciousPayload);

    const profiles = getSavedImportProfiles();
    expect(profiles.length).toBe(1);
    expect(profiles[0].id).toBe('polluted-1');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("handles getItem exceptions gracefully and returns default profiles", () => {
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new Error("SecurityError: Access is denied for localStorage");
    });

    const profiles = getSavedImportProfiles();
    expect(profiles.length).toBe(2);
    expect(profiles[0].id).toBe('default-h10');
  });

  it("saves a new import profile into localStorage", () => {
    const newProfile: ImportProfile = {
      id: 'custom-magnet',
      name: 'Custom Magnet Presets',
      sourceType: 'Helium 10 Magnet',
      mapping: {
        keywordCol: 1,
        volumeCol: 3,
        sfrCol: -1,
        clicksCol: -1,
        convRateCol: -1,
        priceCol: -1
      },
      updatedAt: 1710000000000
    };

    saveImportProfile(newProfile);

    const storedRaw = localStorage.getItem(STORAGE_KEY);
    expect(storedRaw).not.toBeNull();
    const storedProfiles = JSON.parse(storedRaw!);
    expect(storedProfiles.length).toBe(3); // 2 default + 1 new
    expect(storedProfiles[2].id).toBe('custom-magnet');
    expect(storedProfiles[2].name).toBe('Custom Magnet Presets');
  });

  it("updates an existing import profile when id matches", () => {
    const updatedH10: ImportProfile = {
      id: 'default-h10',
      name: 'Updated Helium 10 Cerebro Preset',
      sourceType: 'Helium 10 Cerebro',
      mapping: {
        keywordCol: 0,
        volumeCol: 2,
        sfrCol: 3,
        clicksCol: -1,
        convRateCol: -1,
        priceCol: 4
      },
      updatedAt: 1720000000000
    };

    saveImportProfile(updatedH10);

    const profiles = getSavedImportProfiles();
    expect(profiles.length).toBe(2);
    expect(profiles[0].id).toBe('default-h10');
    expect(profiles[0].name).toBe('Updated Helium 10 Cerebro Preset');
    expect(profiles[0].mapping.volumeCol).toBe(2);
  });

  it("handles setItem exceptions gracefully without throwing", () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error("QuotaExceededError: DOM Exception 22");
    });

    const newProfile: ImportProfile = {
      id: 'custom-quota-test',
      name: 'Quota Exceeded Test',
      sourceType: 'Generic Keyword CSV / Plain Text',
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
  });
});
