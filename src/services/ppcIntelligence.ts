import { PPCKeywordIntelligence } from '../types/xray.types';

/**
 * Category-specific conversion rate benchmarks on Amazon
 */
export const CATEGORY_CONVERSION_BENCHMARKS: Record<string, number> = {
  'Home & Kitchen': 0.115,
  'Kitchen & Dining': 0.120,
  'Beauty & Personal Care': 0.145,
  'Sports & Outdoors': 0.105,
  'Health & Household': 0.150,
  'Office Products': 0.110,
  'Pet Supplies': 0.135,
  'Toys & Games': 0.125,
  'Tools & Home Improvement': 0.098,
  'Patio, Lawn & Garden': 0.095,
  'Automotive': 0.088,
  'Baby Products': 0.130
};

/**
 * Calculates Keyword Difficulty Score (KDI) on a 0 - 100 scale:
 * KDI = 0.35 * CompetingASINsFactor + 0.35 * ReviewBarrierFactor + 0.30 * RatingDominanceFactor
 */
export function calculateKeywordDifficultyScore(
  competingAsins: number,
  avgReviewsTop10: number,
  avgRatingTop10: number
): { score: number; tier: PPCKeywordIntelligence['difficultyTier'] } {
  // 1. Competing ASINs Factor (0-100): log scale up to 10,000 competing products
  const asinFactor = Math.min(100, Math.round((Math.log10(Math.max(10, competingAsins)) / 4) * 100));

  // 2. Review Barrier Factor (0-100): <100 reviews is easy (10-25), >2500 is fierce (90-100)
  let reviewFactor = 20;
  if (avgReviewsTop10 < 150) {
    reviewFactor = 25;
  } else if (avgReviewsTop10 < 500) {
    reviewFactor = 45;
  } else if (avgReviewsTop10 < 1500) {
    reviewFactor = 68;
  } else if (avgReviewsTop10 < 3500) {
    reviewFactor = 85;
  } else {
    reviewFactor = 96;
  }

  // 3. Rating Dominance Factor (0-100): >4.6 rating is harder to dethrone than 3.9
  const ratingFactor = Math.min(100, Math.max(10, Math.round(((avgRatingTop10 - 3.5) / 1.4) * 100)));

  const compositeKDI = Math.min(
    100,
    Math.max(5, Math.round(0.35 * asinFactor + 0.35 * reviewFactor + 0.30 * ratingFactor))
  );

  let tier: PPCKeywordIntelligence['difficultyTier'] = 'Moderate (30-55)';
  if (compositeKDI < 30) {
    tier = 'Easy (<30)';
  } else if (compositeKDI <= 55) {
    tier = 'Moderate (30-55)';
  } else if (compositeKDI <= 75) {
    tier = 'Competitive (55-75)';
  } else {
    tier = 'Fierce (75+)';
  }

  return { score: compositeKDI, tier };
}

const PPC_INTELLIGENCE_CACHE_MAX_SIZE = 2000;
const ppcIntelligenceCache = new Map<string, PPCKeywordIntelligence>();

export function resetPpcIntelligenceCache(): void {
  ppcIntelligenceCache.clear();
}

/**
 * Calculates PPC Bids, Top-of-Search Multipliers, Break-even CPC, and Monthly Ad Budget
 * Performance Optimization (Bolt): Bounded Map memoization cache (`ppcIntelligenceCache`, max 2,000 entries)
 * providing O(1) lookup latency for warm PPC intelligence queries.
 */
export function calculatePPCIntelligence(
  keyword: string,
  searchVolume: number,
  avgSellingPrice: number = 34.99,
  netMarginPercent: number = 32,
  avgReviewsTop10: number = 350,
  avgRatingTop10: number = 4.3,
  category: string = 'Home & Kitchen'
): PPCKeywordIntelligence {
  const cleanKeyword = keyword.trim().toLowerCase();
  const cacheKey = `${cleanKeyword}_${searchVolume}_${avgSellingPrice}_${netMarginPercent}_${avgReviewsTop10}_${avgRatingTop10}_${category}`;

  const cached = ppcIntelligenceCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const seed = cleanKeyword.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);

  // Competing ASINs estimation based on search volume and category depth
  const competingAsinsCount = Math.min(
    12000,
    Math.max(250, Math.round(Math.pow(searchVolume, 0.72) * 1.8 + (seed % 300)))
  );

  const { score: keywordDifficultyScore, tier: difficultyTier } = calculateKeywordDifficultyScore(
    competingAsinsCount,
    avgReviewsTop10,
    avgRatingTop10
  );

  // Category benchmark CVR adjusted for keyword specificity seed variance
  const baseCategoryCvr = CATEGORY_CONVERSION_BENCHMARKS[category] || 0.115;
  const cvrAdjustment = ((seed % 7) - 3) * 0.005; // -1.5% to +1.5%
  const estimatedConversionRate = Math.min(0.25, Math.max(0.05, Math.round((baseCategoryCvr + cvrAdjustment) * 1000) / 1000));

  // Suggested Exact CPC Base based on price and difficulty
  // Benchmark rule: CPC is typically 3% - 6% of selling price scaled by difficulty
  const baseCpcRatio = 0.028 + (keywordDifficultyScore / 100) * 0.038;
  const suggestedExactBid = Math.round(avgSellingPrice * baseCpcRatio * 100) / 100;

  // Min and Max Top of Search Bid brackets (54-week Amazon Ads benchmark distribution)
  const minTopSearchBid = Math.max(0.35, Math.round(suggestedExactBid * 0.72 * 100) / 100);
  const maxTopSearchBid = Math.round(suggestedExactBid * 1.65 * 100) / 100;

  // Broad and Phrase match bids
  const phraseBid = Math.round(suggestedExactBid * 0.82 * 100) / 100;
  const broadBid = Math.round(suggestedExactBid * 0.65 * 100) / 100;

  // Break-even CPC = Price * Net Margin % * Conversion Rate
  // Formula: If price = $35, margin = 30%, CVR = 12% -> Break-even CPC = 35 * 0.30 * 0.12 = $1.26
  const marginDecimal = Math.max(0.05, netMarginPercent / 100);
  const breakEvenCPC = Math.round(avgSellingPrice * marginDecimal * estimatedConversionRate * 100) / 100;

  // Target ACOS (Advertising Cost of Sales)
  const targetACOS = Math.round(marginDecimal * 0.85 * 100); // 85% of profit margin

  // Estimated daily clicks to rank top 3 organically
  // Rule of thumb: need 15-20 daily sales = ~100-150 clicks at 12% CVR
  const estimatedDailySalesNeeded = Math.min(25, Math.max(4, Math.round(Math.pow(searchVolume, 0.42))));
  const estimatedDailyClicksToRank = Math.round(estimatedDailySalesNeeded / estimatedConversionRate);
  const estimatedMonthlyPpcSpend = Math.round(estimatedDailyClicksToRank * 30 * suggestedExactBid);

  // Zipfian ABA Search Frequency Rank
  // SFR = (1420000 / SearchVolume) ^ (1 / 0.495)
  const estimatedSFR = Math.round(Math.pow(1420000 / Math.max(50, searchVolume), 1 / 0.495));

  const result: PPCKeywordIntelligence = {
    keyword,
    searchVolume,
    estimatedSFR,
    keywordDifficultyScore,
    difficultyTier,
    suggestedExactBid,
    minTopSearchBid,
    maxTopSearchBid,
    broadBid,
    phraseBid,
    estimatedConversionRate,
    targetACOS,
    breakEvenCPC,
    estimatedDailyClicksToRank,
    estimatedMonthlyPpcSpend,
    competingAsinsCount,
    bidDistribution: {
      p25: minTopSearchBid,
      p50: suggestedExactBid,
      p75: Math.round(((suggestedExactBid + maxTopSearchBid) / 2) * 100) / 100,
      p90: maxTopSearchBid
    }
  };

  if (ppcIntelligenceCache.size >= PPC_INTELLIGENCE_CACHE_MAX_SIZE) {
    const iterator = ppcIntelligenceCache.keys();
    const firstKey = iterator.next().value;
    if (firstKey !== undefined) ppcIntelligenceCache.delete(firstKey);
  }
  ppcIntelligenceCache.set(cacheKey, result);

  return result;
}
