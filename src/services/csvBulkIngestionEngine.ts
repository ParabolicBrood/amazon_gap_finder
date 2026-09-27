// src/services/csvBulkIngestionEngine.ts
// High-Throughput Streaming Bulk CSV Ingestion & Canonicalization Engine
// Process 100+ Helium 10 & ABA CSV files with true stream/chunk processing to eliminate heap exhaustion and EventLoop blocking

import fs from 'fs';
import readline from 'readline';
import type { Readable } from 'stream';
import {
  sanitizeKeywordPhrase,
  coercePositiveInteger,
  validateAndSanitizeAsin,
  isDangerousPrototypeKey,
  sanitizeFileName
} from './security/csvSanitizer';
import { HeaderMapping, parseCsvLine } from './csvImporterAdvanced';

export interface ThreatDetail {
  fileName: string;
  lineNumber: number;
  threatType: string;
  rawSample: string;
  sanitizedSample: string;
}

export interface BulkIngestionTelemetry {
  totalFiles: number;
  totalProcessedRows: number;
  neutralizedThreats: number;
  uniqueKeywordsIngested: number;
  threatDetails: ThreatDetail[];
}

export interface IngestedKeywordRecord {
  keyword: string;
  searchVolume: number;
  sfr: number;
  competingProducts?: number;
  titleDensity?: number;
  cpr?: number;
  topClickedAsin?: string;
  sourceFile: string;
}

export interface BulkIngestionResult {
  telemetry: BulkIngestionTelemetry;
  records: IngestedKeywordRecord[];
}

export interface BulkFilePayload {
  name: string;
  content?: string | Buffer;
  filepath?: string;
}

/**
 * Stream-process a Readable stream line-by-line to guarantee zero memory accumulation or EventLoop blocking.
 */
export function processCsvStream(
  fileName: string,
  inputStream: Readable,
  canonicalMap: Map<string, IngestedKeywordRecord>,
  telemetry: BulkIngestionTelemetry,
  customMapping?: HeaderMapping
): Promise<void> {
  const safeFileName = sanitizeFileName(fileName);
  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: inputStream,
      crlfDelay: Infinity
    });

    let lineIndex = 0;
    let mapping: HeaderMapping = customMapping || {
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

    let isDone = false;
    const cleanup = () => {
      if (!isDone) {
        isDone = true;
        try {
          rl.close();
        } catch {}
        try {
          inputStream.destroy();
        } catch {}
      }
    };

    rl.on('line', (rawLine: string) => {
      lineIndex++;
      let line = rawLine;
      if (lineIndex === 1) {
        line = line.replace(/^[\uFEFF\uFFFE]/, '').replace(/\0/g, '');
      } else {
        line = line.replace(/\0/g, '');
      }

      if (!line || !line.trim()) return;

      const cols = parseCsvLine(line);
      if (cols.length === 0) return;

      telemetry.totalProcessedRows++;

      // Line 1 header detection
      if (lineIndex === 1) {
        const isHeaderRow = cols.length > 1 && cols.some(h => {
          const col = h.toLowerCase().trim();
          return col.includes('keyword') || col.includes('search') || col.includes('query') || col.includes('asin') || col.includes('term');
        });

        if (isHeaderRow) {
          if (!customMapping) {
            cols.forEach((h, idx) => {
              if (isDangerousPrototypeKey(h)) {
                telemetry.neutralizedThreats++;
                telemetry.threatDetails.push({
                  fileName: safeFileName,
                  lineNumber: 1,
                  threatType: 'PROTOTYPE_POLLUTION_KEY',
                  rawSample: h,
                  sanitizedSample: '[REJECTED_KEY]'
                });
                return;
              }

              const col = h.toLowerCase().trim();
              if (col.includes('keyword phrase') || col.includes('search term') || col.includes('keyword') || col === 'query') {
                mapping.keywordCol = idx;
              } else if (col.includes('search volume') || col === 'volume' || col.includes('monthly searches')) {
                mapping.volumeCol = idx;
              } else if (col.includes('search frequency rank') || col === 'sfr') {
                mapping.sfrCol = idx;
              } else if (col.includes('competing products')) {
                mapping.competingProductsCol = idx;
              } else if (col.includes('title density')) {
                mapping.titleDensityCol = idx;
              } else if (col === 'cpr' || col.includes('cpr (8-day)')) {
                mapping.cprCol = idx;
              } else if (col.includes('clicked asin')) {
                mapping.topClickedAsinCol = idx;
              }
            });
          }
          return;
        }
      }

      const rawKw = cols[mapping.keywordCol] ? cols[mapping.keywordCol].trim() : '';
      if (!rawKw) return;

      // Sanitize keyword phrase (Formula Injection, XSS, Control Characters, Length)
      const kwResult = sanitizeKeywordPhrase(rawKw);

      if (kwResult.neutralizedThreats.length > 0) {
        telemetry.neutralizedThreats += kwResult.neutralizedThreats.length;
        kwResult.neutralizedThreats.forEach(threat => {
          telemetry.threatDetails.push({
            fileName: safeFileName,
            lineNumber: lineIndex,
            threatType: threat.includes('DDE') ? 'FORMULA_INJECTION_DDE' : threat.includes('Formula') ? 'FORMULA_INJECTION_PREFIX' : threat.includes('XSS') ? 'XSS_SCRIPT_TAG' : 'CONTROL_CHARACTERS',
            rawSample: rawKw.substring(0, 80),
            sanitizedSample: kwResult.keyword.substring(0, 80)
          });
        });
      }

      if (kwResult.isInvalid || !kwResult.keyword) {
        return;
      }

      const keyword = kwResult.keyword;
      const keyLower = keyword.toLowerCase();

      // Numerical Field Coercion and Clamping
      let searchVolume = 0;
      if (mapping.volumeCol >= 0 && cols[mapping.volumeCol] !== undefined) {
        searchVolume = coercePositiveInteger(cols[mapping.volumeCol]);
      }

      let sfr = 0;
      if (mapping.sfrCol >= 0 && cols[mapping.sfrCol] !== undefined) {
        sfr = coercePositiveInteger(cols[mapping.sfrCol]);
      }

      let competingProducts: number | undefined;
      if (mapping.competingProductsCol !== undefined && mapping.competingProductsCol >= 0 && cols[mapping.competingProductsCol] !== undefined) {
        competingProducts = coercePositiveInteger(cols[mapping.competingProductsCol]);
      }

      let titleDensity: number | undefined;
      if (mapping.titleDensityCol !== undefined && mapping.titleDensityCol >= 0 && cols[mapping.titleDensityCol] !== undefined) {
        titleDensity = coercePositiveInteger(cols[mapping.titleDensityCol]);
      }

      let cpr: number | undefined;
      if (mapping.cprCol !== undefined && mapping.cprCol >= 0 && cols[mapping.cprCol] !== undefined) {
        cpr = coercePositiveInteger(cols[mapping.cprCol]);
      }

      let topClickedAsin: string | undefined;
      if (mapping.topClickedAsinCol !== undefined && mapping.topClickedAsinCol >= 0 && cols[mapping.topClickedAsinCol] !== undefined) {
        const sanitizedAsin = validateAndSanitizeAsin(cols[mapping.topClickedAsinCol]);
        if (sanitizedAsin) {
          topClickedAsin = sanitizedAsin;
        }
      }

      // Canonicalization & Merge into Map
      const existing = canonicalMap.get(keyLower);
      if (!existing) {
        canonicalMap.set(keyLower, {
          keyword,
          searchVolume,
          sfr,
          competingProducts,
          titleDensity,
          cpr,
          topClickedAsin,
          sourceFile: safeFileName
        });
      } else {
        // Merge rules: take highest search volume or non-zero SFR
        if (searchVolume > existing.searchVolume) {
          existing.searchVolume = searchVolume;
        }
        if (sfr > 0 && (existing.sfr === 0 || sfr < existing.sfr)) {
          existing.sfr = sfr;
        }
        if (competingProducts !== undefined && existing.competingProducts === undefined) {
          existing.competingProducts = competingProducts;
        }
        if (titleDensity !== undefined && existing.titleDensity === undefined) {
          existing.titleDensity = titleDensity;
        }
        if (cpr !== undefined && existing.cpr === undefined) {
          existing.cpr = cpr;
        }
        if (topClickedAsin && !existing.topClickedAsin) {
          existing.topClickedAsin = topClickedAsin;
        }
      }
    });

    let streamError: unknown = null;

    /**
     * Type guard to safely check whether a stream exception is a premature close
     * or closed readline interface without relying on untyped `any`.
     */
    const isPrematureCloseError = (err: unknown): boolean => {
      if (err && typeof err === 'object') {
        const errorObj = err as { code?: string; message?: string };
        return (
          errorObj.code === 'ERR_STREAM_PREMATURE_CLOSE' ||
          (typeof errorObj.message === 'string' && errorObj.message.includes('readline was closed'))
        );
      }
      return false;
    };

    const handleError = (err: unknown) => {
      if (!streamError) {
        streamError = err;
      }
      cleanup();
      if (isPrematureCloseError(err)) {
        resolve();
      } else {
        reject(err);
      }
    };

    rl.on('close', () => {
      cleanup();
      if (streamError) {
        if (isPrematureCloseError(streamError)) {
          resolve();
        } else {
          reject(streamError);
        }
      } else {
        resolve();
      }
    });

    inputStream.on('error', handleError);
    rl.on('error', handleError);
  });
}

/**
 * Execute bulk ingestion pipeline asynchronously over array of file streams / disk file paths (100+ files support)
 */
export async function executeBulkIngestionPipelineAsync(files: BulkFilePayload[]): Promise<BulkIngestionResult> {
  const telemetry: BulkIngestionTelemetry = {
    totalFiles: files.length,
    totalProcessedRows: 0,
    neutralizedThreats: 0,
    uniqueKeywordsIngested: 0,
    threatDetails: []
  };

  const canonicalMap = new Map<string, IngestedKeywordRecord>();

  const NodeReadable = typeof window === 'undefined' ? (require('stream').Readable as typeof Readable) : null;

  const batchSize = 10;
  for (let i = 0; i < files.length; i += batchSize) {
    const chunk = files.slice(i, i + batchSize);
    await Promise.all(
      chunk.map(async (filePayload) => {
        let inputStream: Readable | null = null;

        if (filePayload.filepath) {
          inputStream = fs.createReadStream(filePayload.filepath, { encoding: 'utf-8' });
        } else if (filePayload.content && NodeReadable) {
          const text = typeof filePayload.content === 'string' ? filePayload.content : filePayload.content.toString('utf-8');
          inputStream = NodeReadable.from([text]);
        } else {
          return;
        }

        if (!inputStream) return;

        await processCsvStream(filePayload.name, inputStream, canonicalMap, telemetry);
      })
    );
  }

  telemetry.uniqueKeywordsIngested = canonicalMap.size;

  return {
    telemetry,
    records: Array.from(canonicalMap.values())
  };
}

// Synchronous wrapper for backward compatibility
export function executeBulkIngestionPipeline(files: BulkFilePayload[]): BulkIngestionResult {
  const telemetry: BulkIngestionTelemetry = {
    totalFiles: files.length,
    totalProcessedRows: 0,
    neutralizedThreats: 0,
    uniqueKeywordsIngested: 0,
    threatDetails: []
  };

  const canonicalMap = new Map<string, IngestedKeywordRecord>();

  for (const filePayload of files) {
    const text = typeof filePayload.content === 'string'
      ? filePayload.content
      : (filePayload.content ? filePayload.content.toString('utf-8') : '');
    if (!text) continue;

    const lines = text.split(/\r?\n/);
    let lineIndex = 0;
    let mapping: HeaderMapping = {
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

    for (const line of lines) {
      lineIndex++;
      let rawLine = line;
      if (lineIndex === 1) {
        rawLine = rawLine.replace(/^[\uFEFF\uFFFE]/, '').replace(/\0/g, '');
      } else {
        rawLine = rawLine.replace(/\0/g, '');
      }

      if (!rawLine || !rawLine.trim()) continue;

      const cols = parseCsvLine(rawLine);
      if (cols.length === 0) continue;

      telemetry.totalProcessedRows++;

      if (lineIndex === 1) {
        const isHeaderRow = cols.length > 1 && cols.some(h => {
          const col = h.toLowerCase().trim();
          return col.includes('keyword') || col.includes('search') || col.includes('query') || col.includes('asin') || col.includes('term');
        });

        if (isHeaderRow) {
          cols.forEach((h, idx) => {
            if (isDangerousPrototypeKey(h)) {
              telemetry.neutralizedThreats++;
              telemetry.threatDetails.push({
                fileName: sanitizeFileName(filePayload.name),
                lineNumber: 1,
                threatType: 'PROTOTYPE_POLLUTION_KEY',
                rawSample: h,
                sanitizedSample: '[REJECTED_KEY]'
              });
              return;
            }

            const col = h.toLowerCase().trim();
            if (col.includes('keyword phrase') || col.includes('search term') || col.includes('keyword') || col === 'query') {
              mapping.keywordCol = idx;
            } else if (col.includes('search volume') || col === 'volume' || col.includes('monthly searches')) {
              mapping.volumeCol = idx;
            } else if (col.includes('search frequency rank') || col === 'sfr') {
              mapping.sfrCol = idx;
            } else if (col.includes('competing products')) {
              mapping.competingProductsCol = idx;
            } else if (col.includes('title density')) {
              mapping.titleDensityCol = idx;
            } else if (col === 'cpr' || col.includes('cpr (8-day)')) {
              mapping.cprCol = idx;
            } else if (col.includes('clicked asin')) {
              mapping.topClickedAsinCol = idx;
            }
          });
          continue;
        }
      }

      const rawKw = cols[mapping.keywordCol] ? cols[mapping.keywordCol].trim() : '';
      if (!rawKw) continue;

      const kwResult = sanitizeKeywordPhrase(rawKw);

      if (kwResult.neutralizedThreats.length > 0) {
        telemetry.neutralizedThreats += kwResult.neutralizedThreats.length;
        kwResult.neutralizedThreats.forEach(threat => {
          telemetry.threatDetails.push({
            fileName: sanitizeFileName(filePayload.name),
            lineNumber: lineIndex,
            threatType: threat.includes('DDE') ? 'FORMULA_INJECTION_DDE' : threat.includes('Formula') ? 'FORMULA_INJECTION_PREFIX' : threat.includes('XSS') ? 'XSS_SCRIPT_TAG' : 'CONTROL_CHARACTERS',
            rawSample: rawKw.substring(0, 80),
            sanitizedSample: kwResult.keyword.substring(0, 80)
          });
        });
      }

      if (kwResult.isInvalid || !kwResult.keyword) {
        continue;
      }

      const keyword = kwResult.keyword;
      const keyLower = keyword.toLowerCase();

      let searchVolume = 0;
      if (mapping.volumeCol >= 0 && cols[mapping.volumeCol] !== undefined) {
        searchVolume = coercePositiveInteger(cols[mapping.volumeCol]);
      }

      let sfr = 0;
      if (mapping.sfrCol >= 0 && cols[mapping.sfrCol] !== undefined) {
        sfr = coercePositiveInteger(cols[mapping.sfrCol]);
      }

      let competingProducts: number | undefined;
      if (mapping.competingProductsCol !== undefined && mapping.competingProductsCol >= 0 && cols[mapping.competingProductsCol] !== undefined) {
        competingProducts = coercePositiveInteger(cols[mapping.competingProductsCol]);
      }

      let titleDensity: number | undefined;
      if (mapping.titleDensityCol !== undefined && mapping.titleDensityCol >= 0 && cols[mapping.titleDensityCol] !== undefined) {
        titleDensity = coercePositiveInteger(cols[mapping.titleDensityCol]);
      }

      let cpr: number | undefined;
      if (mapping.cprCol !== undefined && mapping.cprCol >= 0 && cols[mapping.cprCol] !== undefined) {
        cpr = coercePositiveInteger(cols[mapping.cprCol]);
      }

      let topClickedAsin: string | undefined;
      if (mapping.topClickedAsinCol !== undefined && mapping.topClickedAsinCol >= 0 && cols[mapping.topClickedAsinCol] !== undefined) {
        const sanitizedAsin = validateAndSanitizeAsin(cols[mapping.topClickedAsinCol]);
        if (sanitizedAsin) {
          topClickedAsin = sanitizedAsin;
        }
      }

      const existing = canonicalMap.get(keyLower);
      if (!existing) {
        canonicalMap.set(keyLower, {
          keyword,
          searchVolume,
          sfr,
          competingProducts,
          titleDensity,
          cpr,
          topClickedAsin,
          sourceFile: sanitizeFileName(filePayload.name)
        });
      } else {
        if (searchVolume > existing.searchVolume) {
          existing.searchVolume = searchVolume;
        }
        if (sfr > 0 && (existing.sfr === 0 || sfr < existing.sfr)) {
          existing.sfr = sfr;
        }
        if (competingProducts !== undefined && existing.competingProducts === undefined) {
          existing.competingProducts = competingProducts;
        }
        if (titleDensity !== undefined && existing.titleDensity === undefined) {
          existing.titleDensity = titleDensity;
        }
        if (cpr !== undefined && existing.cpr === undefined) {
          existing.cpr = cpr;
        }
        if (topClickedAsin && !existing.topClickedAsin) {
          existing.topClickedAsin = topClickedAsin;
        }
      }
    }
  }

  telemetry.uniqueKeywordsIngested = canonicalMap.size;

  return {
    telemetry,
    records: Array.from(canonicalMap.values())
  };
}
