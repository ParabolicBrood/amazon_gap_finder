// tests/unit/csvBulkIngestionEngine.test.ts
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { Readable } from 'stream';
import {
  executeBulkIngestionPipeline,
  executeBulkIngestionPipelineAsync,
  processCsvStream,
  BulkFilePayload,
  BulkIngestionTelemetry,
  IngestedKeywordRecord
} from '../../src/services/csvBulkIngestionEngine';
import { HeaderMapping } from '../../src/services/csvImporterAdvanced';

describe('csvBulkIngestionEngine Unit Test Suite', () => {
  describe('1. executeBulkIngestionPipeline (Synchronous Wrapper)', () => {
    it('correctly parses Helium 10 / ABA headers and ingests standard keywords', () => {
      const csvContent = `Keyword Phrase,Search Volume,Search Frequency Rank (SFR),Competing Products,Title Density,CPR (8-day),Clicked ASIN
"berberine supplement",15000,120,450,12,15,B08N5WRWNW
"organic matcha powder",25000,85,320,8,20,B07X2M9K8P`;

      const files: BulkFilePayload[] = [
        {
          name: 'h10_export.csv',
          content: csvContent
        }
      ];

      const result = executeBulkIngestionPipeline(files);

      expect(result.telemetry.totalFiles).toBe(1);
      expect(result.telemetry.totalProcessedRows).toBe(3); // 1 header + 2 data rows
      expect(result.telemetry.uniqueKeywordsIngested).toBe(2);
      expect(result.telemetry.neutralizedThreats).toBe(0);
      expect(result.records).toHaveLength(2);

      const berberine = result.records.find(r => r.keyword === 'berberine supplement');
      expect(berberine).toBeDefined();
      expect(berberine?.searchVolume).toBe(15000);
      expect(berberine?.sfr).toBe(120);
      expect(berberine?.competingProducts).toBe(450);
      expect(berberine?.titleDensity).toBe(12);
      expect(berberine?.cpr).toBe(15);
      expect(berberine?.topClickedAsin).toBe('B08N5WRWNW');
      expect(berberine?.sourceFile).toBe('h10_export.csv');
    });

    it('handles Buffer content and ignores empty or invalid keyword lines', () => {
      const csvBuffer = Buffer.from(
        `Search Term,Volume,SFR\n"  ",1000,500\n,,,\n"valid keyword",5000,200\n`
      );

      const files: BulkFilePayload[] = [
        {
          name: 'buffer_sample.csv',
          content: csvBuffer
        }
      ];

      const result = executeBulkIngestionPipeline(files);

      expect(result.telemetry.uniqueKeywordsIngested).toBe(1);
      expect(result.records[0].keyword).toBe('valid keyword');
      expect(result.records[0].searchVolume).toBe(5000);
    });

    it('neutralizes prototype pollution keys in header row and logs telemetry details', () => {
      const csvContent = `Keyword Phrase,Search Volume,__proto__,constructor
"magnesium glycinate",18000,polluted_val,bad_val`;

      const files: BulkFilePayload[] = [
        {
          name: '../../etc/proto_attack.csv',
          content: csvContent
        }
      ];

      const result = executeBulkIngestionPipeline(files);

      expect(result.telemetry.neutralizedThreats).toBeGreaterThanOrEqual(2);
      const protoThreats = result.telemetry.threatDetails.filter(t => t.threatType === 'PROTOTYPE_POLLUTION_KEY');
      expect(protoThreats.length).toBeGreaterThanOrEqual(2);
      expect(protoThreats[0].fileName).toBe('proto_attack.csv'); // Sanitized filename
      expect(protoThreats[0].sanitizedSample).toBe('[REJECTED_KEY]');

      // Valid data row should still be ingested safely
      expect(result.records).toHaveLength(1);
      expect(result.records[0].keyword).toBe('magnesium glycinate');
    });

    it('neutralizes formula injection and XSS threats in keyword phrases', () => {
      const csvContent = `Keyword Phrase,Search Volume
"=cmd|' /C calc'!A0",1000
"<script>alert('xss')</script> ashwagandha",2000`;

      const files: BulkFilePayload[] = [
        {
          name: 'malicious.csv',
          content: csvContent
        }
      ];

      const result = executeBulkIngestionPipeline(files);

      expect(result.telemetry.neutralizedThreats).toBeGreaterThan(0);
      expect(result.records.some(r => r.keyword.includes('ashwagandha'))).toBe(true);

      const ddeThreat = result.telemetry.threatDetails.find(t => t.threatType === 'FORMULA_INJECTION_DDE');
      expect(ddeThreat).toBeDefined();
      expect(ddeThreat?.rawSample).toContain('=cmd|');

      const xssThreat = result.telemetry.threatDetails.find(t => t.threatType === 'XSS_SCRIPT_TAG');
      expect(xssThreat).toBeDefined();
    });

    it('applies canonical map merging rules across duplicate keywords in multiple files', () => {
      const file1 = `Keyword Phrase,Search Volume,SFR,Competing Products
"creatine monohydrate",10000,500,800`;

      const file2 = `Keyword Phrase,Search Volume,SFR,Title Density,Clicked ASIN
"creatine monohydrate",25000,200,15,B09XYZ1234`;

      const files: BulkFilePayload[] = [
        { name: 'file1.csv', content: file1 },
        { name: 'file2.csv', content: file2 }
      ];

      const result = executeBulkIngestionPipeline(files);

      expect(result.telemetry.uniqueKeywordsIngested).toBe(1);
      const record = result.records[0];
      expect(record.keyword).toBe('creatine monohydrate');
      expect(record.searchVolume).toBe(25000); // Higher search volume retained
      expect(record.sfr).toBe(200); // Lower (better) non-zero SFR retained
      expect(record.competingProducts).toBe(800); // Retained from file1
      expect(record.titleDensity).toBe(15); // Backfilled from file2
      expect(record.topClickedAsin).toBe('B09XYZ1234'); // Backfilled from file2
    });

    it('sanitizes invalid ASIN values and handles NaN/Infinity numerical inputs', () => {
      const csvContent = `Keyword,Volume,SFR,Clicked ASIN
"vitamin c serum",NaN,Infinity,DROP TABLE;`;

      const result = executeBulkIngestionPipeline([{ name: 'test.csv', content: csvContent }]);

      expect(result.records).toHaveLength(1);
      expect(result.records[0].searchVolume).toBe(0);
      expect(result.records[0].sfr).toBe(0);
      expect(result.records[0].topClickedAsin).toBeUndefined();
    });
  });

  describe('2. executeBulkIngestionPipelineAsync & processCsvStream (Async Stream Ingestion)', () => {
    it('processes files with filepath from disk asynchronously and aggregates telemetry', async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bulk-test-'));
      const file1Path = path.join(tmpDir, 'disk_file_1.csv');
      const file2Path = path.join(tmpDir, 'disk_file_2.csv');

      fs.writeFileSync(
        file1Path,
        `Keyword Phrase,Search Volume,SFR\n"turmeric curcumin",30000,50\n"black seed oil",12000,150\n`
      );
      fs.writeFileSync(
        file2Path,
        `Keyword Phrase,Search Volume,SFR\n"turmeric curcumin",35000,40\n"castor oil organic",18000,90\n`
      );

      const files: BulkFilePayload[] = [
        { name: 'disk_file_1.csv', filepath: file1Path },
        { name: 'disk_file_2.csv', filepath: file2Path }
      ];

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.telemetry.totalProcessedRows).toBe(6); // (1 header + 2 rows) * 2 files
      expect(result.telemetry.uniqueKeywordsIngested).toBe(3);

      const turmeric = result.records.find(r => r.keyword === 'turmeric curcumin');
      expect(turmeric?.searchVolume).toBe(35000); // Higher search volume merged
      expect(turmeric?.sfr).toBe(40); // Lower SFR merged

      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('handles UTF-8 BOM characters and null bytes on line 1 cleanly', async () => {
      const bomContent = `\uFEFFKeyword Phrase,Search Volume\n"clean\0 keyword",10000\n`;
      const files: BulkFilePayload[] = [
        { name: 'bom_file.csv', content: bomContent }
      ];

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.uniqueKeywordsIngested).toBe(1);
      expect(result.records[0].keyword).toBe('clean keyword');
      expect(result.records[0].searchVolume).toBe(10000);
    });

    it('allows custom HeaderMapping when processing stream directly with processCsvStream', async () => {
      const customCsv = `HeaderKeyword,HeaderVolume,HeaderSFR,HeaderOther\nignore_val,my custom keyword,9999,8888\n`;
      const inputStream = Readable.from([customCsv]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      const customMapping: HeaderMapping = {
        keywordCol: 1,
        volumeCol: 2,
        sfrCol: 3,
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

      await processCsvStream('custom.csv', inputStream, canonicalMap, telemetry, customMapping);

      expect(telemetry.totalProcessedRows).toBe(2);
      expect(canonicalMap.size).toBe(1);
      const record = canonicalMap.get('my custom keyword');
      expect(record).toBeDefined();
      expect(record?.searchVolume).toBe(9999);
      expect(record?.sfr).toBe(8888);
    });

    it('handles empty payloads (neither content nor filepath) gracefully without crashing', async () => {
      const emptyPayloads: BulkFilePayload[] = [
        { name: 'empty_payload_1.csv' },
        { name: 'empty_payload_2.csv', content: '' }
      ];

      const result = await executeBulkIngestionPipelineAsync(emptyPayloads);

      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(0);
      expect(result.records).toHaveLength(0);
    });

    it('batch splits inputs into chunks of 10 during async execution', async () => {
      const files: BulkFilePayload[] = [];
      for (let i = 0; i < 15; i++) {
        files.push({
          name: `chunk_file_${i}.csv`,
          content: `Keyword Phrase,Search Volume\n"chunk keyword ${i}",${1000 + i}\n`
        });
      }

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.totalFiles).toBe(15);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(15);
      expect(result.records).toHaveLength(15);
    });
  });
});
