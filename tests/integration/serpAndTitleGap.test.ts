import { describe, it, expect } from 'vitest';
import {
  DemoFixtureSERPProvider,
  calculateSERPGaps,
  SERPSnapshotCollection
} from '../../src/services/serpSnapshotEngine';
import { calculateTitleGapScore } from '../../src/services/dataTruthValidator';

describe('SERP & Title Gap Integration Suite', () => {
  it('feeds mock organic SERP snapshot and computes gap, review moat, and price dispersion indices', async () => {
    const provider = new DemoFixtureSERPProvider();
    const snapshot: SERPSnapshotCollection = await provider.fetchSnapshot('garlic press', 'US', 'Home & Kitchen');

    expect(snapshot.items.length).toBe(10);

    const gaps = calculateSERPGaps(snapshot);

    expect(gaps.keyword).toBe('Garlic Press');
    expect(gaps.totalResultsAnalyzed).toBe(10);
    expect(gaps.exactTitleCoveragePercent).toBeGreaterThanOrEqual(0);
    expect(gaps.normalizedTitleCoveragePercent).toBeGreaterThanOrEqual(gaps.exactTitleCoveragePercent);
    expect(gaps.top3ReviewMoatAvg).toBeGreaterThan(0);
    expect(gaps.priceDispersion.mean).toBeGreaterThan(0);
    expect(gaps.priceDispersion.min).toBeLessThanOrEqual(gaps.priceDispersion.max);
    expect(gaps.isObserved).toBe(false); // Demo fixture is non-observed
  });

  it('accurately distinguishes exact title gap vs normalized token title gap (ignoring order and stop words)', () => {
    const targetKeyword = 'garlic press stainless steel';
    const sampleTitles = [
      'Stainless Steel Garlic Press with Cleaning Brush', // Normalized match (tokens out of order)
      'Professional Garlic Press Stainless Steel Heavy Duty', // Exact match & Normalized match
      'Ergonomic Garlic Crusher and Slicer - Steel & Metal', // Neither exact nor full normalized
      'Stainless Steel Press for Garlic Cloves and Ginger' // Normalized match with stop words ignored
    ];

    const gapResult = calculateTitleGapScore(targetKeyword, sampleTitles);

    expect(gapResult.totalListingsCount).toBe(4);
    expect(gapResult.exactMatchesCount).toBe(1); // Only title #2 has exact substring "garlic press stainless steel"
    expect(gapResult.normalizedMatchesCount).toBe(3); // Titles #1, #2, and #4 contain all tokens [garlic, press, stainless, steel]
    expect(gapResult.exactMatchPercent).toBe(25);
    expect(gapResult.normalizedMatchPercent).toBe(75);
  });
});
