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

describe("CSV Bulk Ingestion Engine Unit Tests", () => {
  describe("processCsvStream", () => {
    it("processes standard CSV stream with header auto-detection and extracts canonical records", async () => {
      const csvContent = `Keyword Phrase,Search Volume,Search Frequency Rank,Competing Products,Title Density,CPR,Clicked ASIN
"silicone handle grip",15000,1200,500,5,12,B08N5WRWNW
"ergonomic tool sleeve",8500,3400,250,2,8,B07X8YZ123
`;
      const stream = Readable.from([csvContent]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      await processCsvStream("sample_export.csv", stream, canonicalMap, telemetry);

      expect(telemetry.totalProcessedRows).toBe(3); // 1 header row + 2 data rows
      expect(telemetry.neutralizedThreats).toBe(0);
      expect(canonicalMap.size).toBe(2);

      const record1 = canonicalMap.get("silicone handle grip");
      expect(record1).toBeDefined();
      expect(record1?.searchVolume).toBe(15000);
      expect(record1?.sfr).toBe(1200);
      expect(record1?.competingProducts).toBe(500);
      expect(record1?.titleDensity).toBe(5);
      expect(record1?.cpr).toBe(12);
      expect(record1?.topClickedAsin).toBe("B08N5WRWNW");
      expect(record1?.sourceFile).toBe("sample_export.csv");
    });

    it("respects custom column mappings when provided", async () => {
      const csvContent = `custom_kw,custom_vol,custom_sfr
"silicone spatulas",22000,450
`;
      const stream = Readable.from([csvContent]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      const customMapping = {
        keywordCol: 0,
        volumeCol: 1,
        sfrCol: 2,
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

      await processCsvStream("custom_mapping.csv", stream, canonicalMap, telemetry, customMapping);

      expect(canonicalMap.has("silicone spatulas")).toBe(true);
      const rec = canonicalMap.get("silicone spatulas");
      expect(rec?.searchVolume).toBe(22000);
      expect(rec?.sfr).toBe(450);
    });

    it("neutralizes prototype pollution keys in header rows and logs threat details", async () => {
      const csvContent = `Keyword Phrase,Search Volume,__proto__,constructor
"organic matcha powder",45000,invalid,invalid
`;
      const stream = Readable.from([csvContent]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      await processCsvStream("proto_threat.csv", stream, canonicalMap, telemetry);

      expect(telemetry.neutralizedThreats).toBeGreaterThanOrEqual(2);
      const protoThreats = telemetry.threatDetails.filter(t => t.threatType === "PROTOTYPE_POLLUTION_KEY");
      expect(protoThreats.length).toBe(2);
      expect(protoThreats[0].rawSample).toBe("__proto__");
      expect(protoThreats[1].rawSample).toBe("constructor");

      expect(canonicalMap.has("organic matcha powder")).toBe(true);
    });

    it("neutralizes formula injection, XSS tags, and invalid ASINs in rows", async () => {
      const csvContent = `Keyword Phrase,Search Volume,Clicked ASIN
"=cmd|' /C calc'!A0",12000,B08N5WRWNW
"=HYPERLINK(\\"http://malicious.com\\")",18000,INVALID_ASIN_123
"<script>alert('XSS')</script>matcha whisk",9500,B07X8YZ123
`;
      const stream = Readable.from([csvContent]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      await processCsvStream("security_test.csv", stream, canonicalMap, telemetry);

      expect(telemetry.neutralizedThreats).toBeGreaterThan(0);
      expect(canonicalMap.size).toBe(3); // All 3 rows sanitized into canonical keywords

      const matchaWhisk = canonicalMap.get("matcha whisk");
      expect(matchaWhisk).toBeDefined();
      expect(matchaWhisk?.topClickedAsin).toBe("B07X8YZ123");

      // Verify threat details recorded
      expect(telemetry.threatDetails.some(t => t.threatType.startsWith("FORMULA_INJECTION") || t.threatType === "XSS_SCRIPT_TAG")).toBe(true);
    });

    it("applies canonical merging rules for duplicate keyword phrases across stream lines", async () => {
      const csvContent = `Keyword Phrase,Search Volume,Search Frequency Rank,Competing Products,Title Density,CPR,Clicked ASIN
"cast iron skillet",10000,500,100,5,10,
"cast iron skillet",25000,300,,4,,B09ABC1234
`;
      const stream = Readable.from([csvContent]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      await processCsvStream("merge_test.csv", stream, canonicalMap, telemetry);

      expect(canonicalMap.size).toBe(1);
      const merged = canonicalMap.get("cast iron skillet");
      expect(merged?.searchVolume).toBe(25000); // Updated to higher volume (25000 > 10000)
      expect(merged?.sfr).toBe(300); // Updated to better/lower non-zero SFR (300 < 500)
      expect(merged?.competingProducts).toBe(100); // Preserved from initial record
      expect(merged?.titleDensity).toBe(5); // Preserved from initial record
      expect(merged?.cpr).toBe(10); // Preserved from initial record
      expect(merged?.topClickedAsin).toBe("B09ABC1234"); // Backfilled from second record
    });

    it("handles stream errors and resolves gracefully on premature close errors", async () => {
      const stream = new Readable({
        read() {
          const err = new Error("readline was closed");
          (err as { code?: string }).code = "ERR_STREAM_PREMATURE_CLOSE";
          this.emit("error", err);
        }
      });

      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      await expect(processCsvStream("error_stream.csv", stream, canonicalMap, telemetry)).resolves.toBeUndefined();
    });

    it("rejects non-premature close stream errors", async () => {
      const stream = new Readable({
        read() {
          const err = new Error("Fatal disk I/O failure");
          this.emit("error", err);
        }
      });

      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      await expect(processCsvStream("fatal_error.csv", stream, canonicalMap, telemetry)).rejects.toThrow("Fatal disk I/O failure");
    });
  });

  describe("executeBulkIngestionPipelineAsync", () => {
    it("processes string, buffer, and file path payloads across multiple batches asynchronously", async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bulk-async-test-"));
      const files: BulkFilePayload[] = [];

      // Create 12 files to test batching (>10 batch limit)
      for (let i = 0; i < 12; i++) {
        if (i % 3 === 0) {
          files.push({
            name: `file_str_${i}.csv`,
            content: `Keyword Phrase,Search Volume\nkeyword_str_${i},${1000 + i * 100}\n`
          });
        } else if (i % 3 === 1) {
          files.push({
            name: `file_buf_${i}.csv`,
            content: Buffer.from(`Keyword Phrase,Search Volume\nkeyword_buf_${i},${2000 + i * 100}\n`, "utf-8")
          });
        } else {
          const filePath = path.join(tmpDir, `file_disk_${i}.csv`);
          fs.writeFileSync(filePath, `Keyword Phrase,Search Volume\nkeyword_disk_${i},${3000 + i * 100}\n`);
          files.push({
            name: `file_disk_${i}.csv`,
            filepath: filePath
          });
        }
      }

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.totalFiles).toBe(12);
      expect(result.telemetry.totalProcessedRows).toBe(24); // 12 files * (1 header + 1 data line)
      expect(result.telemetry.uniqueKeywordsIngested).toBe(12);
      expect(result.records.length).toBe(12);

      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it("ignores payloads without content or filepath", async () => {
      const files: BulkFilePayload[] = [
        { name: "empty_payload.csv" },
        { name: "valid.csv", content: "Keyword Phrase,Search Volume\nvalid keyword,5000\n" }
      ];

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.telemetry.totalProcessedRows).toBe(2); // 1 header + 1 data row from valid.csv
      expect(result.telemetry.uniqueKeywordsIngested).toBe(1);
      expect(result.records[0].keyword).toBe("valid keyword");
    });
  });

  describe("executeBulkIngestionPipeline", () => {
    it("processes bulk file payloads asynchronously via helper or handles empty inputs", async () => {
      const files: BulkFilePayload[] = [
        {
          name: "sync_file_1.csv",
          content: `Keyword Phrase,Search Volume,Search Frequency Rank\n"cold brew pitcher",18000,850\n"coffee dripper",12000,1100\n`
        },
        {
          name: "sync_file_2.csv",
          content: Buffer.from(`Search Term,Search Volume,Search Frequency Rank\n"cold brew pitcher",22000,600\n"french press",30000,400\n`, "utf-8")
        }
      ];

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.telemetry.totalProcessedRows).toBe(6); // 2 files * (1 header + 2 data lines)
      expect(result.telemetry.uniqueKeywordsIngested).toBe(3);

      const coldBrew = result.records.find(r => r.keyword === "cold brew pitcher");
      expect(coldBrew).toBeDefined();
      expect(coldBrew?.searchVolume).toBe(22000); // Highest volume merged
      expect(coldBrew?.sfr).toBe(600); // Better SFR merged
    });

    it("handles empty files list cleanly", () => {
      const result = executeBulkIngestionPipeline([]);

      expect(result.telemetry.totalFiles).toBe(0);
      expect(result.telemetry.totalProcessedRows).toBe(0);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(0);
      expect(result.records).toEqual([]);
    });
  });
});
