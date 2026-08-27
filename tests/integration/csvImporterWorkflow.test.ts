import { describe, it, expect } from 'vitest';
import { parseAndScoreCsvKeywordsAdvanced } from '../../src/services/csvImporterEngine';

describe('CSV Importer Workflow Integration Suite', () => {
  it('imports Helium 10 Cerebro search query report correctly', () => {
    const cerebroCsv = `Keyword Phrase,Search Volume,Search Frequency Rank,CPR
garlic press,38400,1250,450
stainless steel garlic press,18500,2400,210
garlic rocker crusher,12400,3800,180`;

    const result = parseAndScoreCsvKeywordsAdvanced(cerebroCsv, 'cerebro_export.csv');

    expect(result.summary.sourceType).toBe('Helium 10 Cerebro');
    expect(result.summary.acceptedCount).toBe(3);
    expect(result.summary.invalidCount).toBe(0);
    expect(result.results.length).toBe(3);
    const garlicPress = result.results.find(r => r.keyword === 'garlic press');
    expect(garlicPress?.estimatedMonthlySearches).toBe(38400);
  });

  it('imports Amazon Brand Analytics (ABA) search query report with provenance', () => {
    const abaCsv = `Department,Search Frequency Rank,Search Term,Top Clicked ASIN #1,Top Clicked Conv #1
Home & Kitchen,45,garlic press,B081234567,18.5
Home & Kitchen,120,lemon squeezer,B098765432,22.1`;

    const result = parseAndScoreCsvKeywordsAdvanced(abaCsv, 'aba_q1_report.csv');

    expect(result.summary.sourceType).toBe('Amazon Seller Report');
    expect(result.summary.acceptedCount).toBe(2);
    expect(result.summary.provenance.classification).toBe('first-party seller/account report');
  });

  it('handles corrupted CSV rows, missing columns, and header mismatches gracefully', () => {
    const corruptedCsv = `Header 1,Header 2,Header 3
,0,
garlic press,<script>alert(1)</script>,38400
a,invalid,invalid
heavy duty silicone garlic press,15000,950`;

    const result = parseAndScoreCsvKeywordsAdvanced(corruptedCsv, 'corrupted_file.csv');

    expect(result.summary.invalidCount).toBeGreaterThan(0);
    expect(result.summary.totalRowsParsed).toBe(5);

    // Check sanitized keyword extraction
    const cleanResults = result.results;
    expect(cleanResults.some(r => r.keyword === 'heavy duty silicone garlic press')).toBe(true);
  });
});
