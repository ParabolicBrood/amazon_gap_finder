// src/services/csvImporterEngine.ts
// Universal CSV Importer for Helium 10 Cerebro / Magnet, Amazon Brand Analytics (ABA), & Custom Keyword Files

import { BlueOceanKeywordResult } from "../types";
import { analyzeBlueOceanKeyword, calculateViabilityScore, classifyOpportunity } from "./blueOceanMethodEngine";

export interface ImportedCsvSummary {
  fileName: string;
  sourceType: 'Helium 10 Cerebro' | 'Helium 10 Magnet' | 'Amazon Brand Analytics (ABA)' | 'Jungle Scout' | 'Generic CSV / Plain Text';
  totalRowsParsed: number;
  validKeywordsCount: number;
  gapsFoundCount: number;
  highestViabilityScore: number;
  averageSearchVolume: number;
  importedAt: number;
}

export function parseAndScoreCsvKeywords(
  csvContent: string,
  fileName: string = "export.csv"
): {
  summary: ImportedCsvSummary;
  results: BlueOceanKeywordResult[];
} {
  const lines = csvContent.split(/\r?\n/).filter(line => line.trim().length > 0);
  if (lines.length === 0) {
    return {
      summary: {
        fileName,
        sourceType: 'Generic CSV / Plain Text',
        totalRowsParsed: 0,
        validKeywordsCount: 0,
        gapsFoundCount: 0,
        highestViabilityScore: 0,
        averageSearchVolume: 0,
        importedAt: Date.now()
      },
      results: []
    };
  }

  // Detect header row
  const firstLine = lines[0].toLowerCase();
  let sourceType: ImportedCsvSummary['sourceType'] = 'Generic CSV / Plain Text';
  let keywordColIdx = 0;
  let searchVolumeColIdx = -1;
  let sfrColIdx = -1;
  let startRow = 1;

  if (firstLine.includes('cerebro') || (firstLine.includes('search volume') && firstLine.includes('cpr'))) {
    sourceType = 'Helium 10 Cerebro';
  } else if (firstLine.includes('magnet') || (firstLine.includes('magnet iq score'))) {
    sourceType = 'Helium 10 Magnet';
  } else if (firstLine.includes('search frequency rank') || firstLine.includes('brand analytics') || firstLine.includes('department')) {
    sourceType = 'Amazon Brand Analytics (ABA)';
  } else if (firstLine.includes('jungle scout') || firstLine.includes('opportunity score')) {
    sourceType = 'Jungle Scout';
  }

  // Parse header columns
  const headerCols = parseCsvLine(lines[0]);
  headerCols.forEach((col, idx) => {
    const c = col.toLowerCase().trim();
    if (c.includes('keyword phrase') || c.includes('search term') || c.includes('keyword') || c === 'query') {
      keywordColIdx = idx;
    }
    if (c.includes('search volume') || c.includes('estimated searches') || c === 'volume' || c.includes('monthly searches')) {
      searchVolumeColIdx = idx;
    }
    if (c.includes('search frequency rank') || c === 'sfr') {
      sfrColIdx = idx;
    }
  });

  // If no header detected, process all lines as raw keywords
  if (!firstLine.includes(',') && !firstLine.includes('\t')) {
    startRow = 0;
  }

  const rawKeywords: { keyword: string; volume?: number; sfr?: number }[] = [];

  for (let i = startRow; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length === 0) continue;

    const kw = cols[keywordColIdx] ? cols[keywordColIdx].replace(/^["']|["']$/g, '').trim() : '';
    if (!kw || kw.length < 2 || kw.toLowerCase() === 'keyword phrase' || kw.toLowerCase() === 'search term') continue;

    let volume: number | undefined = undefined;
    if (searchVolumeColIdx >= 0 && cols[searchVolumeColIdx]) {
      const parsedVol = parseInt(cols[searchVolumeColIdx].replace(/[^0-9]/g, ''), 10);
      if (!isNaN(parsedVol)) volume = parsedVol;
    }

    let sfr: number | undefined = undefined;
    if (sfrColIdx >= 0 && cols[sfrColIdx]) {
      const parsedSfr = parseInt(cols[sfrColIdx].replace(/[^0-9]/g, ''), 10);
      if (!isNaN(parsedSfr)) sfr = parsedSfr;
    }

    rawKeywords.push({ keyword: kw, volume, sfr });
  }

  // Deduplicate and evaluate with Blue Ocean Engine
  const uniqueKwMap = new Map<string, { volume?: number; sfr?: number }>();
  for (const item of rawKeywords) {
    const key = item.keyword.toLowerCase();
    if (!uniqueKwMap.has(key)) {
      uniqueKwMap.set(key, item);
    }
  }

  const results: BlueOceanKeywordResult[] = [];
  let totalVol = 0;
  let gapsCount = 0;
  let maxScore = 0;

  for (const [kw, meta] of uniqueKwMap.entries()) {
    // Evaluate through Blue Ocean Engine
    const evalResult = analyzeBlueOceanKeyword(kw, 0, 1, undefined, true);
    
    // Override search volume and SFR if provided from CSV
    if (meta.volume !== undefined && meta.volume > 0) {
      evalResult.estimatedMonthlySearches = meta.volume;
      const { viabilityScore } = calculateViabilityScore({
        searchVolume: meta.volume,
        notInTitlePercent: evalResult.notInTitlePercent,
        avgPrice: evalResult.avgPrice,
        isEvergreen: evalResult.isEvergreen
      });
      evalResult.viabilityScore = viabilityScore;
      const { opportunityLevel, status } = classifyOpportunity(viabilityScore, evalResult.notInTitlePercent, meta.volume);
      evalResult.opportunityLevel = opportunityLevel;
      evalResult.status = status;
    }

    if (meta.sfr !== undefined && meta.sfr > 0) {
      if (evalResult.searchVolumeEvidence) {
        evalResult.searchVolumeEvidence.estimatedSFR = meta.sfr;
      }
      evalResult.estimatedSearchFrequencyRank = meta.sfr;
    }
    
    results.push(evalResult);
    totalVol += evalResult.estimatedMonthlySearches;
    if (evalResult.viabilityScore > maxScore) {
      maxScore = evalResult.viabilityScore;
    }
    if (evalResult.notInTitlePercent >= 70 && evalResult.viabilityScore >= 65) {
      gapsCount++;
    }
  }

  // Sort by viability score descending
  results.sort((a, b) => b.viabilityScore - a.viabilityScore);

  const avgVol = results.length > 0 ? Math.round(totalVol / results.length) : 0;

  const summary: ImportedCsvSummary = {
    fileName,
    sourceType,
    totalRowsParsed: lines.length - startRow,
    validKeywordsCount: results.length,
    gapsFoundCount: gapsCount,
    highestViabilityScore: maxScore,
    averageSearchVolume: avgVol,
    importedAt: Date.now()
  };

  return { summary, results };
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"' || char === "'") {
      inQuotes = !inQuotes;
    } else if ((char === ',' || char === '\t') && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}
