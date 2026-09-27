import { describe, it, expect } from "vitest";
import { Readable } from "stream";
import fs from "fs";
import path from "path";
import os from "os";
import {
  processCsvStream,
  executeBulkIngestionPipelineAsync,
  executeBulkIngestionPipeline,
  BulkIngestionTelemetry,
  IngestedKeywordRecord,
  BulkFilePayload
} from "../../src/services/csvBulkIngestionEngine";

describe("csvBulkIngestionEngine", () => {
  const createTelemetry = (totalFiles = 1): BulkIngestionTelemetry => ({
    totalFiles,
    totalProcessedRows: 0,
    neutralizedThreats: 0,
    uniqueKeywordsIngested: 0,
    threatDetails: []
  });

  describe("processCsvStream", () => {
    it("parses CSV stream with standard Helium 10 / ABA headers and populates canonical map", async () => {
      const csvData = [
        "Keyword Phrase,Search Volume,Search Frequency Rank,Competing Products,Title Density,CPR,Clicked ASIN",
        "organic matcha powder,25000,120,450,15,12,B08N5WRWNW",
        "ceremonial matcha,18000,210,320,8,10,B07954L19G"
      ].join("\n");

      const inputStream = Readable.from([csvData]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      await processCsvStream("helium10_export.csv", inputStream, canonicalMap, telemetry);

      expect(telemetry.totalProcessedRows).toBe(3); // 1 header row + 2 data rows
      expect(canonicalMap.size).toBe(2);

      const record1 = canonicalMap.get("organic matcha powder");
      expect(record1).toBeDefined();
      expect(record1?.keyword).toBe("organic matcha powder");
      expect(record1?.searchVolume).toBe(25000);
      expect(record1?.sfr).toBe(120);
      expect(record1?.competingProducts).toBe(450);
      expect(record1?.titleDensity).toBe(15);
      expect(record1?.cpr).toBe(12);
      expect(record1?.topClickedAsin).toBe("B08N5WRWNW");
      expect(record1?.sourceFile).toBe("helium10_export.csv");
    });

    it("handles BOM markers and null bytes in stream input", async () => {
      const bomCsv = "\uFEFFKeyword Phrase\0,Search Volume\0\n\0berberine 1200mg\0,15000\n";
      const inputStream = Readable.from([bomCsv]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      await processCsvStream("bom_test.csv", inputStream, canonicalMap, telemetry);

      expect(telemetry.totalProcessedRows).toBe(2); // 1 header row + 1 data row
      expect(canonicalMap.has("berberine 1200mg")).toBe(true);
      expect(canonicalMap.get("berberine 1200mg")?.searchVolume).toBe(15000);
    });

    it("detects prototype pollution keys in header row and logs threat telemetry", async () => {
      const maliciousHeaderCsv = "Keyword Phrase,__proto__,constructor,prototype,Search Volume\nmagnesium glycinate,1,2,3,12000";
      const inputStream = Readable.from([maliciousHeaderCsv]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      await processCsvStream("header_attack.csv", inputStream, canonicalMap, telemetry);

      expect(telemetry.neutralizedThreats).toBe(3);
      expect(telemetry.threatDetails.length).toBe(3);
      expect(telemetry.threatDetails[0].threatType).toBe("PROTOTYPE_POLLUTION_KEY");
      expect(telemetry.threatDetails[0].rawSample).toBe("__proto__");
      expect(telemetry.threatDetails[0].sanitizedSample).toBe("[REJECTED_KEY]");
      expect(canonicalMap.has("magnesium glycinate")).toBe(true);
    });

    it("neutralizes formula injection (DDE & prefix), XSS tags, and control characters in keyword phrases", async () => {
      const threatCsv = [
        "Keyword Phrase,Search Volume",
        "=cmd|' /C calc'!A0,100",
        "=SUM(1+1),200",
        "<script>alert('xss')</script>organic tea,300",
        "\x01\x02clean keyword,400"
      ].join("\n");

      const inputStream = Readable.from([threatCsv]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      await processCsvStream("threats.csv", inputStream, canonicalMap, telemetry);

      expect(telemetry.neutralizedThreats).toBeGreaterThan(0);
      const threatTypes = telemetry.threatDetails.map(t => t.threatType);
      expect(threatTypes).toContain("FORMULA_INJECTION_DDE");
      expect(threatTypes).toContain("FORMULA_INJECTION_PREFIX");
      expect(threatTypes).toContain("XSS_SCRIPT_TAG");
      expect(threatTypes).toContain("CONTROL_CHARACTERS");
    });

    it("uses custom header mapping when customMapping parameter is provided", async () => {
      // Column index 0: irrelevant, Column index 1: Keyword, Column index 2: Volume
      const customCsv = [
        "ID,Custom Keyword Header,Custom Volume Header",
        "1,mushroom coffee,8500"
      ].join("\n");

      const inputStream = Readable.from([customCsv]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      const customMapping = {
        keywordCol: 1,
        volumeCol: 2,
        sfrCol: -1,
        clicksCol: -1,
        convRateCol: -1,
        priceCol: -1,
        competingProductsCol: -1,
        titleDensityCol: -1,
        cprCol: -1,
        topClickedAsinCol: -1,
        topClickShareCol: -1,
        topConvShareCol: -1
      };

      await processCsvStream("custom_mapping.csv", inputStream, canonicalMap, telemetry, customMapping);

      expect(canonicalMap.has("mushroom coffee")).toBe(true);
      expect(canonicalMap.get("mushroom coffee")?.searchVolume).toBe(8500);
    });

    it("deduplicates and merges keyword records with canonicalization rules (case insensitive, higher volume, lower non-zero SFR)", async () => {
      const csvData = [
        "Keyword Phrase,Search Volume,Search Frequency Rank,Competing Products,Clicked ASIN",
        "Ashwagandha Supplement,10000,500,200,B011111111",
        "ashwagandha supplement,15000,300,,B022222222", // Higher volume (15k > 10k), lower SFR (300 < 500)
        "ASHWAGANDHA SUPPLEMENT,12000,0,250,"            // Zero SFR ignored, lower volume ignored, backfills missing CPR/density
      ].join("\n");

      const inputStream = Readable.from([csvData]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      await processCsvStream("dedup.csv", inputStream, canonicalMap, telemetry);

      expect(canonicalMap.size).toBe(1);
      const record = canonicalMap.get("ashwagandha supplement");
      expect(record?.keyword).toBe("Ashwagandha Supplement");
      expect(record?.searchVolume).toBe(15000);
      expect(record?.sfr).toBe(300);
      expect(record?.competingProducts).toBe(200);
      expect(record?.topClickedAsin).toBe("B011111111");
    });

    it("handles stream errors and premature stream closures correctly", async () => {
      // 1. Regular stream error causes reject
      const errorStream = new Readable({
        read() {
          this.destroy(new Error("Disk read error"));
        }
      });
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      await expect(processCsvStream("error.csv", errorStream, canonicalMap, telemetry))
        .rejects.toThrow("Disk read error");

      // 2. Premature close error resolves gracefully
      const prematureStream = new Readable({
        read() {
          const err = new Error("stream closed prematurely");
          (err as any).code = "ERR_STREAM_PREMATURE_CLOSE";
          this.destroy(err);
        }
      });
      await expect(processCsvStream("premature.csv", prematureStream, canonicalMap, telemetry))
        .resolves.toBeUndefined();
    });
  });

  describe("executeBulkIngestionPipelineAsync", () => {
    it("processes string content, Buffer content, and disk files with correct aggregated telemetry", async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bulk-async-test-"));
      const diskFilePath = path.join(tmpDir, "disk_file.csv");
      fs.writeFileSync(diskFilePath, "Keyword Phrase,Search Volume\nelectrolyte powder,30000\n");

      const filePayloads: BulkFilePayload[] = [
        {
          name: "string_file.csv",
          content: "Keyword Phrase,Search Volume\ncreatine monohydrate,50000\n"
        },
        {
          name: "buffer_file.csv",
          content: Buffer.from("Keyword Phrase,Search Volume\nwhey protein isolate,75000\n")
        },
        {
          name: "disk_file.csv",
          filepath: diskFilePath
        },
        {
          name: "empty_payload.csv" // Neither content nor filepath
        }
      ];

      const result = await executeBulkIngestionPipelineAsync(filePayloads);

      expect(result.telemetry.totalFiles).toBe(4);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(3);
      expect(result.records.length).toBe(3);

      const keywords = result.records.map(r => r.keyword);
      expect(keywords).toContain("creatine monohydrate");
      expect(keywords).toContain("whey protein isolate");
      expect(keywords).toContain("electrolyte powder");

      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it("processes multi-file payload batches exceeding single chunk size (> 10 files)", async () => {
      const payloads: BulkFilePayload[] = [];
      for (let i = 0; i < 15; i++) {
        payloads.push({
          name: `batch_file_${i}.csv`,
          content: `Keyword Phrase,Search Volume\nkeyword_item_${i},${1000 + i}\n`
        });
      }

      const result = await executeBulkIngestionPipelineAsync(payloads);

      expect(result.telemetry.totalFiles).toBe(15);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(15);
      expect(result.records.length).toBe(15);
    });
  });

  describe("executeBulkIngestionPipeline (Synchronous Wrapper)", () => {
    it("synchronously processes payloads with strings, buffers, and threat neutralization", () => {
      const payloads: BulkFilePayload[] = [
        {
          name: "sync_threats.csv",
          content: "Keyword Phrase,__proto__,Search Volume\n=cmd|' /C calc'!A0,1,100\nmagnesium L-threonate,2,22000\n"
        },
        {
          name: "sync_buffer.csv",
          content: Buffer.from("Keyword Phrase,Search Volume\nmagnesium l-threonate,25000\n")
        }
      ];

      const result = executeBulkIngestionPipeline(payloads);

      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.telemetry.neutralizedThreats).toBeGreaterThan(0);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(2); // 1 sanitized formula keyword + 1 deduplicated magnesium L-threonate

      const magRecord = result.records.find(r => r.keyword.toLowerCase().includes("magnesium"));
      expect(magRecord).toBeDefined();
      expect(magRecord?.searchVolume).toBe(25000); // Updated to higher search volume (25000 > 22000)
    });

    it("handles empty payloads gracefully without throwing exceptions", () => {
      const payloads: BulkFilePayload[] = [
        { name: "empty.csv", content: "" },
        { name: "no_content.csv" }
      ];

      const result = executeBulkIngestionPipeline(payloads);

      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.telemetry.totalProcessedRows).toBe(0);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(0);
      expect(result.records).toEqual([]);
    });
  });
});
