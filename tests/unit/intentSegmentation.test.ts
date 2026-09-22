import { describe, it, expect } from 'vitest';
import { extractIntentTokens, classifyListingIntent, resetIntentTokenCache } from '../../src/services/transformersIntentEngine';
import { categorizeCompetitorListing, segmentPage1Competitors } from '../../src/services/blueOceanMethodEngine';

describe('In-Browser Intent Segmentation', () => {
  it('should extract root intent tokens for "berberine powder"', () => {
    resetIntentTokenCache();
    const tokens = extractIntentTokens('berberine powder');
    expect(tokens.formFactor).toBe('powder');
    expect(tokens.coreNoun).toBe('berberine');
  });

  it('should return identical cached intent tokens reference on repeated calls', () => {
    resetIntentTokenCache();
    const tokens1 = extractIntentTokens('organic turmeric capsules for joint pain');
    const tokens2 = extractIntentTokens('  ORGANIC TURMERIC CAPSULES FOR JOINT PAIN  ');
    expect(tokens1).toBe(tokens2); // Identical reference from memoization cache
    expect(tokens1.formFactor).toBe('capsule');
    expect(tokens1.attributes).toContain('organic');
  });

  it('should classify "berberine powder" vs "berberine capsules"', () => {
    const directMatch = classifyListingIntent('BulkSupplements Pure Berberine HCl Powder 100g', 'berberine powder');
    expect(directMatch.classification).toBe('Direct Intent Match');

    const substitute = classifyListingIntent('NutraLife Berberine Capsules 1200mg', 'berberine powder');
    expect(substitute.classification).toBe('Substitute');
    expect(['capsule', 'capsules']).toContain(substitute.detectedFormFactor);
  });

  it('should classify tea vs powder on powder search', () => {
    const teaMatch = classifyListingIntent('Herbal Tea Berberine Loose Tea Leaves', 'berberine powder');
    expect(['Substitute', 'Cross-Category/Fallback', 'Semantic Match']).toContain(teaMatch.classification);
  });

  it('should perform 6-category competitor segmentation accurately', () => {
    const listings = [
      { title: 'BulkSupplements Berberine Powder 100g', boughtPastMonth: 400 },
      { title: 'PureNature Berberine Powder', boughtPastMonth: 250 },
      { title: 'NutraLife Berberine Capsules 1200mg', boughtPastMonth: 5000 },
      { title: 'GummyVites Berberine Gummies 60ct', boughtPastMonth: 3000 },
      { title: 'General Herbal Blood Sugar Support', boughtPastMonth: 100 }
    ];

    const breakdown = segmentPage1Competitors(listings, 'berberine powder');

    expect(breakdown.directCompetitorsCount).toBeGreaterThanOrEqual(2);
    expect(breakdown.substituteInjectionsCount).toBeGreaterThanOrEqual(2);
    expect(breakdown.substituteMonthlySales).toBeGreaterThanOrEqual(5000);
  });
});
