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
  BulkFilePayload,
  BulkIngestionTelemetry,
  IngestedKeywordRecord
} from '../../src/services/csvBulkIngestionEngine';

describe('csvBulkIngestionEngine Unit Test Suite', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'csv-ingestion-tests-'));
  });

  afterEach(() => {
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe('processCsvStream', () => {
    it('parses a standard CSV stream with automatic header detection and mapping', async () => {
      const csvData = [
        'Keyword Phrase,Search Volume,Search Frequency Rank,Clicked ASIN,Competing Products,Title Density,CPR',
        '"silicone handle grip",15000,1200,B08N5WRWNW,500,5,12',
        '"ergonomic tool sleeve",8500,3400,B07X8YZ123,300,3,8'
      ].join('\n');

      const inputStream = Readable.from([csvData]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      await processCsvStream('test_report.csv', inputStream, canonicalMap, telemetry);

      expect(telemetry.totalProcessedRows).toBe(3);
      expect(canonicalMap.size).toBe(2);

      const record1 = canonicalMap.get('silicone handle grip');
      expect(record1).toBeDefined();
      expect(record1?.keyword).toBe('silicone handle grip');
      expect(record1?.searchVolume).toBe(15000);
      expect(record1?.sfr).toBe(1200);
      expect(record1?.topClickedAsin).toBe('B08N5WRWNW');
      expect(record1?.competingProducts).toBe(500);
      expect(record1?.titleDensity).toBe(5);
      expect(record1?.cpr).toBe(12);
      expect(record1?.sourceFile).toBe('test_report.csv');

      const record2 = canonicalMap.get('ergonomic tool sleeve');
      expect(record2?.searchVolume).toBe(8500);
    });

    it('respects a custom HeaderMapping when supplied', async () => {
      const csvData = [
        'CustomHeaderKeyword,CustomHeaderVolume,CustomHeaderSfr',
        'custom keyword phrase,5000,2000'
      ].join('\n');

      const inputStream = Readable.from([csvData]);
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

      await processCsvStream('custom_map.csv', inputStream, canonicalMap, telemetry, customMapping);

      expect(canonicalMap.size).toBe(1);
      const rec = canonicalMap.get('custom keyword phrase');
      expect(rec?.searchVolume).toBe(5000);
      expect(rec?.sfr).toBe(2000);
    });

    it('detects and neutralizes prototype pollution header keys', async () => {
      const csvData = [
        'Keyword Phrase,Search Volume,__proto__,constructor,prototype',
        'berberine supplement,12000,bad_proto,bad_ctor,bad_proto_type'
      ].join('\n');

      const inputStream = Readable.from([csvData]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      await processCsvStream('proto.csv', inputStream, canonicalMap, telemetry);

      expect(telemetry.neutralizedThreats).toBe(3);
      expect(telemetry.threatDetails.filter(t => t.threatType === 'PROTOTYPE_POLLUTION_KEY').length).toBe(3);
      expect(canonicalMap.has('berberine supplement')).toBe(true);

      const testObj: Record<string, unknown> = {};
      expect(testObj.polluted).toBeUndefined();
    });

    it('handles UTF-8/UTF-16 BOM markers and embedded null bytes correctly', async () => {
      const bomData = '\uFEFFKeyword Phrase,Search Volume\n"organic\0 matcha\0 powder",25000\n';
      const inputStream = Readable.from([bomData]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      await processCsvStream('bom.csv', inputStream, canonicalMap, telemetry);

      expect(canonicalMap.has('organic matcha powder')).toBe(true);
      expect(canonicalMap.get('organic matcha powder')?.searchVolume).toBe(25000);
    });

    it('sanitizes malicious formula injection, XSS tags, and control characters in keyword phrases', async () => {
      const csvData = [
        'Keyword Phrase,Search Volume',
        '"=cmd|\' /C calc\'!A0",1000',
        '"<script>alert(\'xss\')</script>organic turmeric",2000',
        '"control\x07 char\x1F keyword",3000',
        '"x",4000' // Should be discarded as invalid (< 2 characters)
      ].join('\n');

      const inputStream = Readable.from([csvData]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      await processCsvStream('threats.csv', inputStream, canonicalMap, telemetry);

      expect(telemetry.neutralizedThreats).toBeGreaterThan(0);
      expect(canonicalMap.has('x')).toBe(false); // Invalid short keyword excluded
      expect(canonicalMap.has('organic turmeric')).toBe(true);
      expect(canonicalMap.has('control char keyword')).toBe(true);
    });

    it('coerces numerical fields and validates ASIN strings', async () => {
      const csvData = [
        'Search Term,Search Volume,Search Frequency Rank,Clicked ASIN',
        '"ashwagandha gummies","$15,400.50","1,250",B08N5WRWNW',
        '"magnesium glycinate","INVALID_NUM","INVALID_SFR",INVALID_ASIN_123'
      ].join('\n');

      const inputStream = Readable.from([csvData]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      await processCsvStream('coercion.csv', inputStream, canonicalMap, telemetry);

      const ashwagandha = canonicalMap.get('ashwagandha gummies');
      expect(ashwagandha?.searchVolume).toBe(15400);
      expect(ashwagandha?.sfr).toBe(1250);
      expect(ashwagandha?.topClickedAsin).toBe('B08N5WRWNW');

      const magnesium = canonicalMap.get('magnesium glycinate');
      expect(magnesium?.searchVolume).toBe(0);
      expect(magnesium?.sfr).toBe(0);
      expect(magnesium?.topClickedAsin).toBeUndefined();
    });

    it('merges records in canonicalMap taking maximum volume, lowest non-zero SFR, and backfilling optional fields', async () => {
      const csvPart1 = [
        'Keyword Phrase,Search Volume,Search Frequency Rank,Competing Products',
        '"collagen peptides",10000,5000,200'
      ].join('\n');

      const csvPart2 = [
        'Keyword Phrase,Search Volume,Search Frequency Rank,Title Density,Clicked ASIN',
        '"collagen peptides",18000,2000,4,B09ABC1234'
      ].join('\n');

      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 2,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      await processCsvStream('file1.csv', Readable.from([csvPart1]), canonicalMap, telemetry);
      await processCsvStream('file2.csv', Readable.from([csvPart2]), canonicalMap, telemetry);

      const merged = canonicalMap.get('collagen peptides');
      expect(merged?.searchVolume).toBe(18000); // Updated to higher search volume
      expect(merged?.sfr).toBe(2000); // Updated to lower (better) non-zero SFR
      expect(merged?.competingProducts).toBe(200); // Retained from file1
      expect(merged?.titleDensity).toBe(4); // Backfilled from file2
      expect(merged?.topClickedAsin).toBe('B09ABC1234'); // Backfilled from file2
      expect(merged?.sourceFile).toBe('file1.csv'); // Retained original source filename
    });

    it('handles premature stream close and closed readline errors gracefully without throwing', async () => {
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      const prematureStream = new Readable({
        read() {
          const err = new Error('Premature close') as Error & { code?: string };
          err.code = 'ERR_STREAM_PREMATURE_CLOSE';
          this.destroy(err);
        }
      });

      await expect(
        processCsvStream('premature.csv', prematureStream, canonicalMap, telemetry)
      ).resolves.not.toThrow();
    });

    it('rejects on unexpected stream errors', async () => {
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry: BulkIngestionTelemetry = {
        totalFiles: 1,
        totalProcessedRows: 0,
        neutralizedThreats: 0,
        uniqueKeywordsIngested: 0,
        threatDetails: []
      };

      const errorStream = new Readable({
        read() {
          this.destroy(new Error('Fatal I/O Read Error'));
        }
      });

      await expect(
        processCsvStream('fatal.csv', errorStream, canonicalMap, telemetry)
      ).rejects.toThrow('Fatal I/O Read Error');
    });
  });

  describe('executeBulkIngestionPipelineAsync', () => {
    it('ingests multiple payloads using string content, Buffer content, and disk filepath streams', async () => {
      const filePath1 = path.join(tempDir, 'disk_file_1.csv');
      fs.writeFileSync(
        filePath1,
        'Keyword Phrase,Search Volume,Search Frequency Rank\n"disk file keyword",12000,500\n'
      );

      const files: BulkFilePayload[] = [
        {
          name: 'file_disk.csv',
          filepath: filePath1
        },
        {
          name: 'file_string.csv',
          content: 'Keyword Phrase,Search Volume\n"string file keyword",8000\n'
        },
        {
          name: 'file_buffer.csv',
          content: Buffer.from('Keyword Phrase,Search Volume\n"buffer file keyword",9500\n', 'utf-8')
        }
      ];

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.totalFiles).toBe(3);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(3);
      expect(result.records.length).toBe(3);

      const diskRec = result.records.find(r => r.keyword === 'disk file keyword');
      expect(diskRec?.searchVolume).toBe(12000);
      expect(diskRec?.sfr).toBe(500);

      const stringRec = result.records.find(r => r.keyword === 'string file keyword');
      expect(stringRec?.searchVolume).toBe(8000);

      const bufferRec = result.records.find(r => r.keyword === 'buffer file keyword');
      expect(bufferRec?.searchVolume).toBe(9500);
    });

    it('handles files > 10 in batch chunks correctly', async () => {
      const files: BulkFilePayload[] = [];
      const totalFiles = 15;

      for (let i = 0; i < totalFiles; i++) {
        files.push({
          name: `chunk_file_${i}.csv`,
          content: `Keyword Phrase,Search Volume\n"keyword chunk item ${i}",${1000 + i}\n`
        });
      }

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.totalFiles).toBe(15);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(15);
      expect(result.records.length).toBe(15);
    });

    it('skips invalid or missing file payload sources gracefully', async () => {
      const files: BulkFilePayload[] = [
        {
          name: 'empty_payload.csv'
        },
        {
          name: 'valid_payload.csv',
          content: 'Keyword Phrase,Search Volume\n"valid keyword phrase",5000\n'
        }
      ];

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(1);
      expect(result.records[0].keyword).toBe('valid keyword phrase');
    });

    it('deduplicates keywords cross-file and computes combined telemetry metrics', async () => {
      const files: BulkFilePayload[] = [
        {
          name: 'file_a.csv',
          content: [
            'Search Term,Search Volume,__proto__',
            '"duplicate keyword",5000,bad_proto',
            '"unique keyword a",3000,clean'
          ].join('\n')
        },
        {
          name: 'file_b.csv',
          content: [
            'Search Term,Search Volume',
            '"duplicate keyword",12000',
            '"unique keyword b",4000'
          ].join('\n')
        }
      ];

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.telemetry.neutralizedThreats).toBe(1);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(3); // duplicate keyword, unique keyword a, unique keyword b

      const dupRec = result.records.find(r => r.keyword === 'duplicate keyword');
      expect(dupRec?.searchVolume).toBe(12000); // Merged higher volume from file_b
    });
  });

  describe('executeBulkIngestionPipeline (Synchronous Wrapper)', () => {
    it('synchronously processes multiple file payloads and returns telemetry with records', () => {
      const files: BulkFilePayload[] = [
        {
          name: 'sync_file_1.csv',
          content: [
            'Keyword Phrase,Search Volume,Search Frequency Rank,__proto__',
            '"sync keyword one",10000,500,danger',
            '"x",2000,100,danger' // Invalid short keyword (<2 chars)
          ].join('\n')
        },
        {
          name: 'sync_file_2.csv',
          content: Buffer.from([
            'Keyword Phrase,Search Volume',
            '"sync keyword two",15000'
          ].join('\n'), 'utf-8')
        }
      ];

      const result = executeBulkIngestionPipeline(files);

      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.telemetry.neutralizedThreats).toBeGreaterThan(0);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(2);
      expect(result.records.length).toBe(2);

      const kw1 = result.records.find(r => r.keyword === 'sync keyword one');
      expect(kw1?.searchVolume).toBe(10000);
      expect(kw1?.sfr).toBe(500);

      const kw2 = result.records.find(r => r.keyword === 'sync keyword two');
      expect(kw2?.searchVolume).toBe(15000);
    });

    it('handles empty content or non-Node environments safely in synchronous mode', () => {
      const files: BulkFilePayload[] = [
        {
          name: 'empty.csv'
        }
      ];

      const result = executeBulkIngestionPipeline(files);
      expect(result.telemetry.totalFiles).toBe(1);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(0);
      expect(result.records).toEqual([]);
    });
  });
});
