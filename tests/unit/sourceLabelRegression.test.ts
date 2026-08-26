// tests/unit/sourceLabelRegression.test.ts
import { describe, it, expect } from 'vitest';
import { getSourceLabelInfo, getAllowedProviderName, canBePrimeGap } from '../../src/utils/sourceLabelUtils';

describe('Source Labeling & Truth-in-Data Regression Suite', () => {
  it('visibly and persistently labels demo fixtures as "Demo fixture — not marketplace data"', () => {
    const labelInfo = getSourceLabelInfo({ isDemoFixture: true, sourceName: 'seed-niche-demo' });
    expect(labelInfo.displayLabel).toBe('Demo fixture — not marketplace data');
    expect(labelInfo.isObserved).toBe(false);
    expect(labelInfo.isDemoFixture).toBe(true);
  });

  it('labels modeled outputs as "Modeled estimate"', () => {
    const labelInfo = getSourceLabelInfo({ isObserved: false, sourceName: 'Heuristic Engine' });
    expect(labelInfo.displayLabel).toBe('Modeled estimate');
    expect(labelInfo.isObserved).toBe(false);
  });

  it('identifies exact source and import timestamp for imported data', () => {
    const ts = 1700000000000;
    const labelInfo = getSourceLabelInfo({ isObserved: true, sourceName: 'Seller Central CSV Export', retrievedTimestamp: ts });
    expect(labelInfo.displayLabel).toContain('Imported from Seller Central CSV Export');
    expect(labelInfo.displayLabel).toContain(new Date(ts).toLocaleString());
    expect(labelInfo.isObserved).toBe(true);
  });

  it('omits provider name unless an approved provider request successfully returned data', () => {
    expect(getAllowedProviderName('Keepa API', true)).toBe('Keepa API');
    expect(getAllowedProviderName('SP-API', true)).toBe('SP-API');
    expect(getAllowedProviderName('Keepa API', false)).toBeNull();
    expect(getAllowedProviderName('Keepa API', true, true)).toBeNull(); // demo fixture
    expect(getAllowedProviderName('Unauthorized Scraper', true)).toBeNull();
  });

  it('prevents Prime Gap classification on demo or low-confidence / modeled data', () => {
    // Demo fixture -> cannot be Prime Gap
    expect(canBePrimeGap(true, 95, true)).toBe(false);

    // Modeled / unobserved -> cannot be Prime Gap
    expect(canBePrimeGap(false, 90, false)).toBe(false);

    // Observed but low confidence (<80) -> cannot be Prime Gap
    expect(canBePrimeGap(true, 75, false)).toBe(false);

    // Observed and high confidence (>=80) -> eligible for Prime Gap
    expect(canBePrimeGap(true, 88, false)).toBe(true);
  });
});
