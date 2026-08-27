import { describe, it, expect } from 'vitest';
import { damerauLevenshteinDistance, normalizeAndCheckQueryTypo } from '../../src/services/dataSanitizer';
import { analyzeBlueOceanKeyword, runBFSRelevancyDiscovery } from '../../src/services/blueOceanMethodEngine';

describe('Intelligent Fuzzy Spelling & Typo Tolerance', () => {
  it('correctly calculates Damerau-Levenshtein edit distance including transpositions', () => {
    expect(damerauLevenshteinDistance('pwoder', 'powder')).toBe(1);
    expect(damerauLevenshteinDistance('berberin', 'berberine')).toBe(1);
    expect(damerauLevenshteinDistance('organik', 'organic')).toBe(1);
    expect(damerauLevenshteinDistance('same', 'same')).toBe(0);
  });

  it('normalizes minor real-world buyer typos (edit distance <= 2)', () => {
    const res1 = normalizeAndCheckQueryTypo('berberin powder');
    expect(res1.isCorrected).toBe(true);
    expect(res1.normalizedQuery).toBe('berberine powder');
    expect(res1.statusTag).toBe('🔧 Corrected Typo');

    const res2 = normalizeAndCheckQueryTypo('berberine pwoder');
    expect(res2.isCorrected).toBe(true);
    expect(res2.normalizedQuery).toBe('berberine powder');
    expect(res2.statusTag).toBe('🔧 Corrected Typo');

    const res3 = normalizeAndCheckQueryTypo('organik berberine');
    expect(res3.isCorrected).toBe(true);
    expect(res3.normalizedQuery).toBe('organic berberine');
    expect(res3.statusTag).toBe('🔧 Corrected Typo');
  });

  it('uses Amazon live SERP suggestions when present on HTML', () => {
    const res = normalizeAndCheckQueryTypo('berberin powdr', 'berberine powder');
    expect(res.isCorrected).toBe(true);
    expect(res.normalizedQuery).toBe('berberine powder');
    expect(res.correctionSource).toBe('live-serp-suggestion');
  });

  it('rejects big mistakes and random keyboard smashing', () => {
    const smashRes = normalizeAndCheckQueryTypo('asdfghj berberine');
    expect(smashRes.isInvalidOrGibberish).toBe(true);
    expect(smashRes.statusTag).toBe('⚠️ Invalid / High Typo Error - Discarded from Discovery Tree');

    const repeatRes = normalizeAndCheckQueryTypo('bbbrrrberin');
    expect(repeatRes.isInvalidOrGibberish).toBe(true);
    expect(repeatRes.statusTag).toBe('⚠️ Invalid / High Typo Error - Discarded from Discovery Tree');
  });

  it('ensures analyzeBlueOceanKeyword discards gibberish queries without generating search volume', () => {
    const analysis = analyzeBlueOceanKeyword('asdfghj berberine');

    expect(analysis.estimatedMonthlySearches).toBe(0);
    expect(analysis.viabilityScore).toBe(0);
    expect(analysis.typoStatus).toBe('⚠️ Invalid / High Typo Error - Discarded from Discovery Tree');
    expect(analysis.details).toContain('⚠️ Invalid / High Typo Error');
  });

  it('prevents runBFSRelevancyDiscovery from adding gibberish tokens to discovery tree', async () => {
    const results = await runBFSRelevancyDiscovery(['asdfghj berberine'], {
      maxDepth: 1,
      timerLimitSeconds: 10,
      maxKeywords: 10,
      minGapThreshold: 70,
      targetPriceMin: 15,
      targetPriceMax: 85,
      useProxy: false,
      marketplace: 'US'
    });

    expect(results.length).toBe(0);
  });
});
