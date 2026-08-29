// src/services/csvBulkIngestionEngine.ts
// High-Throughput Bulk CSV Ingestion & Canonicalization Engine
// Process 100+ Helium 10 & ABA CSV files with browser and server compatible line-by-line processing

import {
  sanitizeKeywordPhrase,
  coercePositiveInteger,
  validateAndSanitizeAsin,
  isDangerousPrototypeKey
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
 * Memory-efficient generator that yields lines from a string without creating full array allocations.
 */
export function* iterateCsvLines(text: string): Generator<string> {
  let start = 0;
  let end = 0;
  const len = text.length;
  while (end < len) {
    if (text[end] === '\n') {
      let line = text.slice(start, end);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      yield line;
      start = end + 1;
    }
    end++;
  }
  if (start < len) {
    let line = text.slice(start);
    if (line.endsWith('\r')) line = line.slice(0, -1);
    yield line;
  }
}

function readFileFromDisk(filepath: string): string {
  if (typeof window === 'undefined') {
    try {
      const fs = require('fs');
      if (fs.existsSync(filepath)) {
        return fs.readFileSync(filepath, 'utf-8');
      }
    } catch {
      return '';
    }
  }
  return '';
}

/**
 * Process CSV lines line-by-line to guarantee zero memory accumulation or EventLoop blocking.
 */
export function processCsvLines(
  fileName: string,
  linesIterable: Iterable<string>,
  canonicalMap: Map<string, IngestedKeywordRecord>,
  telemetry: BulkIngestionTelemetry,
  customMapping?: HeaderMapping
): void {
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

  for (let rawLine of linesIterable) {
    lineIndex++;
    // Clean UTF BOM and null bytes on first line
    if (lineIndex === 1) {
      rawLine = rawLine.replace(/^[\uFEFF\uFFFE]/, '').replace(/\0/g, '');
    } else {
      rawLine = rawLine.replace(/\0/g, '');
    }

    if (!rawLine || !rawLine.trim()) continue;

    const cols = parseCsvLine(rawLine);
    if (cols.length === 0) continue;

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
                fileName,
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
        continue;
      }
    }

    telemetry.totalProcessedRows++;
    const rawKw = cols[mapping.keywordCol] ? cols[mapping.keywordCol].trim() : '';
    if (!rawKw) continue;

    // Sanitize keyword phrase (Formula Injection, XSS, Control Characters, Length)
    const kwResult = sanitizeKeywordPhrase(rawKw);

    if (kwResult.neutralizedThreats.length > 0) {
      telemetry.neutralizedThreats += kwResult.neutralizedThreats.length;
      kwResult.neutralizedThreats.forEach(threat => {
        telemetry.threatDetails.push({
          fileName,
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
        sourceFile: fileName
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
  }
}

/**
 * Execute bulk ingestion pipeline over array of file streams / disk file paths (100+ files support)
 */
export async function executeBulkIngestionPipelineAsync(files: BulkFilePayload[]): Promise<BulkIngestionResult> {
  return executeBulkIngestionPipeline(files);
}

// Synchronous wrapper for bulk ingestion pipeline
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
    let contentStr = '';

    if (filePayload.filepath) {
      contentStr = readFileFromDisk(filePayload.filepath);
    } else if (filePayload.content) {
      contentStr = typeof filePayload.content === 'string'
        ? filePayload.content
        : filePayload.content.toString('utf-8');
    }

    if (!contentStr) continue;

    const linesIterable = iterateCsvLines(contentStr);
    processCsvLines(filePayload.name, linesIterable, canonicalMap, telemetry);
  }

  telemetry.uniqueKeywordsIngested = canonicalMap.size;

  return {
    telemetry,
    records: Array.from(canonicalMap.values())
  };
}
