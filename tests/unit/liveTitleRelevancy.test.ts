import { describe, it, expect } from 'vitest';
import {
  extractKeywordTokens,
  tokenizeAndStem,
  cleanAmazonTitle,
  decodeHtmlEntities,
  classifyTitleMatchTier,
  calculateRelevancyGap
} from '../../src/services/titleIntentParser';

describe('Live Amazon Competitor Title Relevancy Engine', () => {
  it('extracts essential root tokens and strips punctuation & stop-words', () => {
    const keyword = 'organic moringa leaf powder for smoothies';
    const tokens = extractKeywordTokens(keyword);
    expect(tokens).toEqual(['organic', 'moringa', 'leaf', 'powder', 'smoothies']);

    const stemmed = tokenizeAndStem(keyword);
    expect(stemmed).toEqual(['organic', 'moringa', 'leaf', 'powder', 'smoothie']);
  });

  it('decodes HTML entities and cleans 200+ character raw Amazon titles without crashing', () => {
    const rawAmazonTitle = `Organic Moringa Leaf Powder 100% Pure &amp; Natural &quot;Superfood&quot; - Non-GMO &amp; Gluten Free - 8 oz (226g) Resealable Bag - Packed with Vitamins &amp; Minerals for Energy &amp; Immune Support&#39;s Daily Health Boost [Upgraded 2026 Batch]`;

    expect(rawAmazonTitle.length).toBeGreaterThan(200);

    const decoded = decodeHtmlEntities(rawAmazonTitle);
    expect(decoded).not.toContain('&amp;');
    expect(decoded).not.toContain('&quot;');
    expect(decoded).not.toContain('&#39;');

    const cleaned = cleanAmazonTitle(rawAmazonTitle);
    expect(cleaned).toContain('moringa leaf powder');
    expect(cleaned).not.toContain('2026');
  });

  it('scores exact title matches as 0% Gap (Weight: 1.0)', () => {
    const keyword = 'organic moringa leaf powder';
    const listings = [
      { title: 'Organic Moringa Leaf Powder 8 oz Resealable Pouch', sponsored: false },
      { title: 'Pure Organic Moringa Leaf Powder 1lb Bulk', sponsored: false },
      { title: 'Organic Moringa Leaf Powder Superfood Formula', sponsored: false },
      { title: 'Fresh Organic Moringa Leaf Powder 500g', sponsored: false }
    ];

    listings.forEach(l => {
      const match = classifyTitleMatchTier(l.title, keyword);
      expect(match.tier).toBe(1);
      expect(match.matchWeight).toBe(1.0);
      expect(match.isMatch).toBe(true);
      expect(match.missingTokens).toHaveLength(0);
    });

    const gapResult = calculateRelevancyGap(listings, keyword);
    expect(gapResult.relevancyCoveragePercent).toBe(100);
    expect(gapResult.relevancyGapPercent).toBe(0);
  });

  it('scores wrong product forms (e.g. capsules for a powder query) as 100% Missing Gap (Weight: 0.0)', () => {
    const keyword = 'organic moringa leaf powder';
    const listings = [
      { title: 'Organic Moringa Leaf Capsules 1200mg - 120 Veggie Caps', sponsored: false },
      { title: 'Moringa Leaf Extract Pills 500mg', sponsored: false },
      { title: 'Pure Moringa Oleifera Tablets for Immune Support', sponsored: false }
    ];

    listings.forEach(l => {
      const match = classifyTitleMatchTier(l.title, keyword);
      expect(match.matchWeight).toBe(0.0);
      expect(match.isMatch).toBe(false);
      expect(match.missingTokens).toContain('powder');
    });

    const gapResult = calculateRelevancyGap(listings, keyword);
    expect(gapResult.relevancyCoveragePercent).toBe(0);
    expect(gapResult.relevancyGapPercent).toBe(100);
  });

  it('scores scattered token matches (>=75%) as Stemmed/Partial Match (Weight: 0.5)', () => {
    const keyword = 'organic moringa leaf powder';
    // Title has 3 of 4 tokens ('moringa', 'leaf', 'powder' - missing 'organic' = 75% match) scattered in title
    const title = 'Moringa Leaf Superfood Drink Powder 8oz';
    const match = classifyTitleMatchTier(title, keyword);

    expect(match.tier).toBe(2);
    expect(match.matchWeight).toBe(0.5);
    expect(match.isMatch).toBe(true);
    expect(match.presentTokens).toContain('moringa');
    expect(match.presentTokens).toContain('leaf');
    expect(match.presentTokens).toContain('powder');
    expect(match.missingTokens).toContain('organic');
  });

  it('calculates exact Relevancy Gap % across Page-1 organic listings', () => {
    const keyword = 'organic moringa leaf powder';
    const organicListings = [
      { title: 'Organic Moringa Leaf Powder 8 oz', sponsored: false },           // Exact Match (1.0)
      { title: 'Moringa Leaf Superfood Powder', sponsored: false },              // Stemmed Match 75%+ (0.5)
      { title: 'Organic Moringa Capsules 1200mg', sponsored: false },            // Wrong Form Factor (0.0)
      { title: 'Green Superfood Powder Blend', sponsored: false },               // Missing Core Noun (0.0)
      { title: 'Moringa Leaf Tea Bags 50ct', sponsored: false },                 // Wrong Form Factor (0.0)
      { title: 'Organic Moringa Leaf Powder 100g', sponsored: false },           // Exact Match (1.0)
      { title: 'Pure Moringa Leaf Powder 1lb', sponsored: false },              // Stemmed Match 75%+ (0.5)
      { title: 'Moringa Powder 500g Bulk', sponsored: false },                   // Missing Modifier (<75%) (0.0)
      { title: 'Organic Moringa Leaf Powder Smoothie Mix', sponsored: false },    // Exact Match (1.0)
      { title: 'Superfood Greens Drink Mix', sponsored: false }                 // Missing Gap (0.0)
    ];

    // Total weights = 1.0 + 0.5 + 0.0 + 0.0 + 0.0 + 1.0 + 0.5 + 0.0 + 1.0 + 0.0 = 4.0
    // Total Organic Sampled = 10
    // Relevancy Coverage % = (4.0 / 10) * 100 = 40%
    // Relevancy Gap % = (1 - 4.0 / 10) * 100 = 60%
    const res = calculateRelevancyGap(organicListings, keyword);

    expect(res.organicSampled).toBe(10);
    expect(res.organicTier1Count).toBe(3);
    expect(res.organicTier2Count).toBe(2);
    expect(res.relevancyCoveragePercent).toBe(40);
    expect(res.relevancyGapPercent).toBe(60);
  });
});
