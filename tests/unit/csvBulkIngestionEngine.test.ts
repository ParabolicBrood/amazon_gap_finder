import { describe, it, expect } from 'vitest';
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

describe('csvBulkIngestionEngine Unit Tests', () => {
  const createTelemetry = (): BulkIngestionTelemetry => ({
    totalFiles: 1,
    totalProcessedRows: 0,
    neutralizedThreats: 0,
    uniqueKeywordsIngested: 0,
    threatDetails: []
  });

  describe('processCsvStream', () => {
    it('parses standard Helium 10 CSV stream and populates canonical map', async () => {
      const csvData = [
        'Keyword Phrase,Search Volume,Search Frequency Rank,Competing Products,Title Density,CPR,Clicked ASIN',
        'berberine 1200mg,15000,1200,350,5,12,B08N5WRWNW',
        'magnesium glycinate,45000,450,1200,15,45,B07X8YZ123'
      ].join('\n');

      const inputStream = Readable.from([csvData]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      await processCsvStream('helium10.csv', inputStream, canonicalMap, telemetry);

      expect(telemetry.totalProcessedRows).toBe(3); // 1 header + 2 data rows
      expect(canonicalMap.size).toBe(2);

      const berberine = canonicalMap.get('berberine 1200mg');
      expect(berberine).toBeDefined();
      expect(berberine?.searchVolume).toBe(15000);
      expect(berberine?.sfr).toBe(1200);
      expect(berberine?.competingProducts).toBe(350);
      expect(berberine?.titleDensity).toBe(5);
      expect(berberine?.cpr).toBe(12);
      expect(berberine?.topClickedAsin).toBe('B08N5WRWNW');
      expect(berberine?.sourceFile).toBe('helium10.csv');
    });

    it('uses custom mapping when provided', async () => {
      const csvData = [
        'Keyword Phrase,Search Volume,Search Frequency Rank',
        'ashwagandha organic,22000,800'
      ].join('\n');

      const inputStream = Readable.from([csvData]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      const customMapping: HeaderMapping = {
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

      await processCsvStream('custom.csv', inputStream, canonicalMap, telemetry, customMapping);

      expect(canonicalMap.size).toBe(1);
      const ashwagandha = canonicalMap.get('ashwagandha organic');
      expect(ashwagandha?.searchVolume).toBe(22000);
      expect(ashwagandha?.sfr).toBe(800);
    });

    it('neutralizes prototype pollution keys in CSV headers', async () => {
      const csvData = [
        'Keyword Phrase,Search Volume,__proto__,constructor,prototype',
        'turmeric curcumin,18000,bad,bad,bad'
      ].join('\n');

      const inputStream = Readable.from([csvData]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      await processCsvStream('proto.csv', inputStream, canonicalMap, telemetry);

      expect(telemetry.neutralizedThreats).toBeGreaterThanOrEqual(3);
      const protoThreats = telemetry.threatDetails.filter(t => t.threatType === 'PROTOTYPE_POLLUTION_KEY');
      expect(protoThreats.length).toBe(3);
      expect(protoThreats[0].sanitizedSample).toBe('[REJECTED_KEY]');
    });

    it('neutralizes formula injection, XSS, control characters, and invalid ASINs', async () => {
      const csvData = [
        'Keyword Phrase,Search Volume,Search Frequency Rank,Clicked ASIN',
        '=cmd|\'/C calc\'!A0,10000,500,INVALID_ASIN_123',
        '<script>alert("XSS")</script>glutathione capsule,8000,900,B09ABC1234'
      ].join('\n');

      const inputStream = Readable.from([csvData]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      await processCsvStream('malicious.csv', inputStream, canonicalMap, telemetry);

      expect(telemetry.neutralizedThreats).toBeGreaterThan(0);
      expect(telemetry.threatDetails.some(t => t.threatType === 'FORMULA_INJECTION_DDE')).toBe(true);

      const glutathione = canonicalMap.get('glutathione capsule');
      expect(glutathione).toBeDefined();
      expect(glutathione?.topClickedAsin).toBe('B09ABC1234');

      const formulaResult = Array.from(canonicalMap.values()).find(r => r.searchVolume === 10000);
      expect(formulaResult).toBeDefined();
      expect(formulaResult?.topClickedAsin).toBeUndefined(); // invalid ASIN rejected
    });

    it('strips UTF-8/UTF-16 BOM and null bytes', async () => {
      const bomData = '\uFEFFKeyword Phrase,Search Volume\n\0creative coaster\0,5000\n';
      const inputStream = Readable.from([bomData]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      await processCsvStream('bom.csv', inputStream, canonicalMap, telemetry);

      expect(canonicalMap.has('creative coaster')).toBe(true);
      expect(canonicalMap.get('creative coaster')?.searchVolume).toBe(5000);
    });

    it('applies merge rules when duplicate keywords are encountered', async () => {
      const csvData = [
        'Keyword Phrase,Search Volume,Search Frequency Rank,Competing Products,Clicked ASIN',
        'silicone spatula,10000,2000,500,',
        'SILICONE SPATULA,15000,1500,,B001234567'
      ].join('\n');

      const inputStream = Readable.from([csvData]);
      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      await processCsvStream('duplicates.csv', inputStream, canonicalMap, telemetry);

      expect(canonicalMap.size).toBe(1);
      const spatula = canonicalMap.get('silicone spatula');
      expect(spatula?.searchVolume).toBe(15000); // Higher search volume chosen
      expect(spatula?.sfr).toBe(1500); // Lower non-zero SFR chosen
      expect(spatula?.competingProducts).toBe(500); // Backfilled from first
      expect(spatula?.topClickedAsin).toBe('B001234567'); // Backfilled from second
    });

    it('handles stream ERR_STREAM_PREMATURE_CLOSE gracefully', async () => {
      const inputStream = new Readable({
        read() {
          const err = new Error('Premature close');
          (err as any).code = 'ERR_STREAM_PREMATURE_CLOSE';
          this.destroy(err);
        }
      });

      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      await expect(processCsvStream('error.csv', inputStream, canonicalMap, telemetry)).resolves.toBeUndefined();
    });

    it('rejects standard stream errors', async () => {
      const inputStream = new Readable({
        read() {
          this.destroy(new Error('Generic disk I/O failure'));
        }
      });

      const canonicalMap = new Map<string, IngestedKeywordRecord>();
      const telemetry = createTelemetry();

      await expect(processCsvStream('error.csv', inputStream, canonicalMap, telemetry)).rejects.toThrow('Generic disk I/O failure');
    });
  });

  describe('executeBulkIngestionPipelineAsync', () => {
    it('processes multiple files asynchronously with content payload', async () => {
      const files: BulkFilePayload[] = [
        {
          name: 'file1.csv',
          content: 'Keyword Phrase,Search Volume\ncollagen peptides,50000\n'
        },
        {
          name: 'file2.csv',
          content: Buffer.from('Keyword Phrase,Search Volume\nCollagen Peptides,60000\nwhey protein,30000\n')
        }
      ];

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.telemetry.totalProcessedRows).toBe(5); // (1 hdr + 1 row) + (1 hdr + 2 rows) = 5
      expect(result.telemetry.uniqueKeywordsIngested).toBe(2);
      expect(result.records.length).toBe(2);

      const collagen = result.records.find(r => r.keyword === 'collagen peptides');
      expect(collagen?.searchVolume).toBe(60000);
    });

    it('processes disk file payloads via filepath', async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bulk-async-test-'));
      const filePath1 = path.join(tmpDir, 'disk_file_1.csv');
      const filePath2 = path.join(tmpDir, 'disk_file_2.csv');

      fs.writeFileSync(filePath1, 'Keyword Phrase,Search Volume\nelectrolyte powder,25000\n');
      fs.writeFileSync(filePath2, 'Keyword Phrase,Search Volume\nhydration packet,18000\n');

      const files: BulkFilePayload[] = [
        { name: 'disk_file_1.csv', filepath: filePath1 },
        { name: 'disk_file_2.csv', filepath: filePath2 }
      ];

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.records.length).toBe(2);

      fs.rmSync(tmpDir, { recursive: true, force: true });
    });

    it('handles batching (> 10 files)', async () => {
      const files: BulkFilePayload[] = [];
      for (let i = 0; i < 15; i++) {
        files.push({
          name: `batch_${i}.csv`,
          content: `Keyword Phrase,Search Volume\nitem_${i}_kw,${1000 + i}\n`
        });
      }

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.totalFiles).toBe(15);
      expect(result.records.length).toBe(15);
    });

    it('handles empty or missing content gracefully', async () => {
      const files: BulkFilePayload[] = [
        { name: 'empty1.csv' },
        { name: 'empty2.csv', content: '' }
      ];

      const result = await executeBulkIngestionPipelineAsync(files);

      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.records.length).toBe(0);
    });
  });

  describe('executeBulkIngestionPipeline', () => {
    it('synchronously processes file payloads and computes telemetry', () => {
      const files: BulkFilePayload[] = [
        {
          name: 'sync1.csv',
          content: 'Keyword Phrase,Search Volume,Search Frequency Rank\nvitamin c serum,35000,600\n'
        },
        {
          name: 'sync2.csv',
          content: 'Keyword Phrase,Search Volume,Search Frequency Rank\nVITAMIN C SERUM,40000,500\nretinol cream,28000,900\n'
        }
      ];

      const result = executeBulkIngestionPipeline(files);

      expect(result.telemetry.totalFiles).toBe(2);
      expect(result.telemetry.totalProcessedRows).toBe(5);
      expect(result.telemetry.uniqueKeywordsIngested).toBe(2);
      expect(result.records.length).toBe(2);

      const vitC = result.records.find(r => r.keyword === 'vitamin c serum');
      expect(vitC?.searchVolume).toBe(40000);
      expect(vitC?.sfr).toBe(500);
    });

    it('neutralizes prototype keys in synchronous execution header', () => {
      const files: BulkFilePayload[] = [
        {
          name: 'sync_proto.csv',
          content: 'Keyword Phrase,Search Volume,__proto__\nniacinamide serum,12000,bad\n'
        }
      ];

      const result = executeBulkIngestionPipeline(files);

      expect(result.telemetry.neutralizedThreats).toBe(1);
      expect(result.records.length).toBe(1);
    });
  });
});
