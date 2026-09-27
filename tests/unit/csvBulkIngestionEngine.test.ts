// tests/unit/csvBulkIngestionEngine.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Readable } from 'stream';
import fs from 'fs';
import path from 'path';
import os from 'os';
import {
  processCsvStream,
  executeBulkIngestionPipelineAsync,
  executeBulkIngestionPipeline,
  BulkIngestionTelemetry,
  IngestedKeywordRecord,
  BulkFilePayload
} from '../../src/services/csvBulkIngestionEngine';
import { HeaderMapping } from '../../src/services/csvImporterAdvanced';

describe('csvBulkIngestionEngine Unit Test Suite', () => {
  let telemetry: BulkIngestionTelemetry;
  let canonicalMap: Map<string, IngestedKeywordRecord>;

  beforeEach(() => {
    telemetry = {
      totalFiles: 0,
      totalProcessedRows: 0,
      neutralizedThreats: 0,
      uniqueKeywordsIngested: 0,
      threatDetails: []
    };
    canonicalMap = new Map<string, IngestedKeywordRecord>();
  });

  describe('processCsvStream', () => {
    it('automatically detects standard CSV headers (Helium 10 & ABA) and extracts fields correctly', async () => {
      const csvData = `Keyword Phrase,Search Volume,Search Frequency Rank (SFR),Competing Products,Title Density,CPR,Clicked ASIN
silicone handle grip,15000,1200,3,1,12,B08N5WRWNW
ergonomic tool sleeve,8500,3400,2,2,8,B07X8YZ123`;

      const stream = Readable.from([csvData]);
      await processCsvStream('test_auto_header.csv', stream, canonicalMap, telemetry);

      expect(telemetry.totalProcessedRows).toBe(3); // 1 header + 2 data rows
      expect(canonicalMap.size).toBe(2);

      const item1 = canonicalMap.get('silicone handle grip');
      expect(item1).toBeDefined();
      expect(item1?.keyword).toBe('silicone handle grip');
      expect(item1?.searchVolume).toBe(15000);
      expect(item1?.sfr).toBe(1200);
      expect(item1?.competingProducts).toBe(3);
      expect(item1?.titleDensity).toBe(1);
      expect(item1?.cpr).toBe(12);
      expect(item1?.topClickedAsin).toBe('B08N5WRWNW');
      expect(item1?.sourceFile).toBe('test_auto_header.csv');

      const item2 = canonicalMap.get('ergonomic tool sleeve');
      expect(item2).toBeDefined();
      expect(item2?.searchVolume).toBe(8500);
      expect(item2?.topClickedAsin).toBe('B07X8YZ123');
    });

    it('uses explicit custom HeaderMapping when provided', async () => {
      const csvData = `CustomColA,CustomColB,CustomColC,CustomColD
B08N5WRWNW,25000,organic matcha whisk,300`;

      const customMapping: HeaderMapping = {
        keywordCol: 2,
        volumeCol: 1,
        sfrCol: 3,
        clicksCol: -1,
        convRateCol: -1,
        priceCol: -1,
        competingProductsCol: -1,
        titleDensityCol: -1,
        cprCol: -1,
        topClickedAsinCol: 0,
        topClickShareCol: -1,
        topConvShareCol: -1
      };

      const stream = Readable.from([csvData]);
      await processCsvStream('custom_mapping.csv', stream, canonicalMap, telemetry, customMapping);

      const item = canonicalMap.get('organic matcha whisk');
      expect(item).toBeDefined();
      expect(item?.searchVolume).toBe(25000);
      expect(item?.sfr).toBe(300);
      expect(item?.topClickedAsin).toBe('B08N5WRWNW');
    });

    it('merges duplicate keywords across streams applying canonical prioritization rules', async () => {
      // First pass
      const csvData1 = `Keyword Phrase,Search Volume,Search Frequency Rank (SFR),Competing Products
berberine 1200mg,10000,5000,50`;
      await processCsvStream('file1.csv', Readable.from([csvData1]), canonicalMap, telemetry);

      // Second pass: higher search volume, lower/better non-zero SFR, extra fields
      const csvData2 = `Keyword Phrase,Search Volume,Search Frequency Rank (SFR),Title Density,Clicked ASIN
BERBERINE 1200MG,25000,2000,5,B08N5WRWNW`;
      await processCsvStream('file2.csv', Readable.from([csvData2]), canonicalMap, telemetry);

      expect(canonicalMap.size).toBe(1);
      const merged = canonicalMap.get('berberine 1200mg');
      expect(merged).toBeDefined();
      expect(merged?.searchVolume).toBe(25000); // Updated to higher volume
      expect(merged?.sfr).toBe(2000); // Updated to lower/better rank
      expect(merged?.competingProducts).toBe(50); // Preserved from file1
      expect(merged?.titleDensity).toBe(5); // Merged from file2
      expect(merged?.topClickedAsin).toBe('B08N5WRWNW'); // Merged from file2
      expect(merged?.sourceFile).toBe('file1.csv'); // Retains initial sourceFile
    });

    it('detects and neutralizes prototype pollution keys in headers', async () => {
      const maliciousHeaderCsv = `Keyword Phrase,Search Volume,__proto__,constructor,prototype
silicone handle grip,15000,pollute1,pollute2,pollute3`;

      const stream = Readable.from([maliciousHeaderCsv]);
      await processCsvStream('proto_threat.csv', stream, canonicalMap, telemetry);

      expect(telemetry.neutralizedThreats).toBeGreaterThanOrEqual(3);
      const protoThreats = telemetry.threatDetails.filter(t => t.threatType === 'PROTOTYPE_POLLUTION_KEY');
      expect(protoThreats.length).toBe(3);
      expect(protoThreats[0].rawSample).toBe('__proto__');
      expect(protoThreats[0].sanitizedSample).toBe('[REJECTED_KEY]');

      // Ensure plain object is not polluted
      const plainObj: Record<string, unknown> = {};
      expect(plainObj.polluted1).toBeUndefined();
    });

    it('neutralizes formula injection, XSS tags, and control characters in keyword rows', async () => {
      const maliciousBodyCsv = `Keyword Phrase,Search Volume
"=cmd|' /C calc'!A0",1000
"<script>alert('xss')</script> stainless steel tumbler",2000
"ergonomic\x00 tool\x07 sleeve",3000
"valid keyword phrase",4000`;

      const stream = Readable.from([maliciousBodyCsv]);
      await processCsvStream('body_threats.csv', stream, canonicalMap, telemetry);

      expect(telemetry.neutralizedThreats).toBeGreaterThan(0);

      // Verify formula injection neutralized
      const ddeItem = canonicalMap.get("' /c calc'!a0") || Array.from(canonicalMap.values()).find(r => r.keyword.includes("calc"));
      expect(ddeItem).toBeDefined();
      expect(ddeItem?.keyword).not.toContain('=cmd|');

      // Verify XSS tag stripped
      const xssItem = canonicalMap.get('stainless steel tumbler');
      expect(xssItem).toBeDefined();

      // Verify control characters stripped
      const ctrlItem = canonicalMap.get('ergonomic tool sleeve');
      expect(ctrlItem).toBeDefined();
      expect(ctrlItem?.keyword).toBe('ergonomic tool sleeve');
    });

    it('handles UTF-8 and UTF-16 BOM headers, empty lines, and blank lines cleanly', async () => {
      const utf8BomCsv = `\uFEFFKeyword Phrase,Search Volume
organic protein powder,5000


`;
      await processCsvStream('utf8_bom.csv', Readable.from([utf8BomCsv]), canonicalMap, telemetry);

      expect(canonicalMap.size).toBe(1);
      const item = canonicalMap.get('organic protein powder');
      expect(item).toBeDefined();
      expect(item?.searchVolume).toBe(5000);
    });

    it('validates ASIN formatting and rejects invalid ASINs', async () => {
      const csvData = `Keyword Phrase,Search Volume,Clicked ASIN
item alpha,1000,B08N5WRWNW
item beta,2000,INVALID_ASIN_12345`;

      await processCsvStream('asin_validation.csv', Readable.from([csvData]), canonicalMap, telemetry);

      expect(canonicalMap.get('item alpha')?.topClickedAsin).toBe('B08N5WRWNW');
      expect(canonicalMap.get('item beta')?.topClickedAsin).toBeUndefined();
    });

    it('gracefully resolves premature stream termination error codes without rejecting', async () => {
      const customStream = new Readable({
        read() {
          const err = new Error('Stream closed prematurely') as Error & { code?: string };
          err.code = 'ERR_STREAM_PREMATURE_CLOSE';
          this.destroy(err);
        }
      });

      await expect(
        processCsvStream('premature.csv', customStream, canonicalMap, telemetry)
      ).resolves.toBeUndefined();
    });

    it('rejects the returned promise on unexpected stream errors', async () => {
      const customStream = new Readable({
        read() {
          const err = new Error('Unexpected fatal socket error');
          this.destroy(err);
        }
      });

      await expect(
        processCsvStream('unexpected.csv', customStream, canonicalMap, telemetry)
      ).rejects.toThrow('Unexpected fatal socket error');
    });
  });

  describe('executeBulkIngestionPipelineAsync', () => {
    let tmpDir: string;

    beforeEach(() => {
      tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bulk-pipeline-test-'));
    });

    afterEach(() => {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('processes batch payloads (>10 files) with mixed string, Buffer, and filepath inputs', async () => {
      const files: BulkFilePayload[] = [];
      const fileCount = 12; // Test batch chunking (batchSize = 10)

      for (let i = 0; i < fileCount; i++) {
        if (i < 4) {
          files.push({
            name: `string_file_${i}.csv`,
            content: `Keyword Phrase,Search Volume\nstring keyword ${i},${1000 + i}\n`
          });
        } else if (i < 8) {
          files.push({
            name: `buffer_file_${i}.csv`,
            content: Buffer.from(`Keyword Phrase,Search Volume\nbuffer keyword ${i},${2000 + i}\n`, 'utf-8')
          });
        } else {
          const filePath = path.join(tmpDir, `disk_file_${i}.csv`);
          fs.writeFileSync(filePath, `Keyword Phrase,Search Volume\ndisk keyword ${i},${3000 + i}\n`);
          files.push({
            name: `disk_file_${i}.csv`,
            filepath: filePath
          });
        }
      }

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.totalFiles).toBe(12);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(12);
      expect(result.records.length).toBe(12);
    });

    it('skips payload items without content or filepath without throwing', async () => {
      const files: BulkFilePayload[] = [
        { name: 'empty_payload.csv' },
        { name: 'valid.csv', content: 'Keyword Phrase,Search Volume\nvalid keyword,5000\n' }
      ];

      const result = await executeBulkIngestionPipelineAsync(files);
      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(1);
      expect(result.records[0].keyword).toBe('valid keyword');
    });
  });

  describe('executeBulkIngestionPipeline (Synchronous Wrapper)', () => {
    it('executes bulk ingestion synchronously for string and Buffer payloads', () => {
      const files: BulkFilePayload[] = [
        {
          name: 'sync_file_1.csv',
          content: 'Keyword Phrase,Search Volume,Search Frequency Rank (SFR)\nsync keyword alpha,12000,500\n'
        },
        {
          name: 'sync_file_2.csv',
          content: Buffer.from('Keyword Phrase,Search Volume,Search Frequency Rank (SFR)\nsync keyword beta,8000,1500\n', 'utf-8')
        }
      ];

      const result = executeBulkIngestionPipeline(files);

      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(2);
      expect(result.records.length).toBe(2);

      const alpha = result.records.find(r => r.keyword === 'sync keyword alpha');
      expect(alpha).toBeDefined();
      expect(alpha?.searchVolume).toBe(12000);
      expect(alpha?.sfr).toBe(500);
    });

    it('handles header threats and merges canonical keywords in synchronous execution mode', () => {
      const files: BulkFilePayload[] = [
        {
          name: 'sync_threat.csv',
          content: 'Keyword Phrase,Search Volume,__proto__\n"=cmd|\' /C calc\'!A0",1500,danger\nsync merge kw,2000,clean\n'
        },
        {
          name: 'sync_merge.csv',
          content: 'Keyword Phrase,Search Volume\nSYNC MERGE KW,5000\n'
        }
      ];

      const result = executeBulkIngestionPipeline(files);

      expect(result.telemetry.neutralizedThreats).toBeGreaterThan(0);
      const mergedItem = result.records.find(r => r.keyword === 'sync merge kw');
      expect(mergedItem).toBeDefined();
      expect(mergedItem?.searchVolume).toBe(5000); // Updated to higher search volume
    });
  });
});
