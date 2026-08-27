/**
 * src/services/rankingDifficultyEngine.ts
 * Organic Ranking Difficulty Matrix & Competitor Moat Audit Engine
 * Evaluates 12+ organic ranking signals to classify competitor defensibility and overall keyword difficulty.
 */

import { ScrapedListing } from './clientLiveScraper';

export type ListingDifficultyTier = 'VERY HARD' | 'HARD' | 'MODERATE' | 'EASY';

export interface CompetitorRankingAudit {
  asin: string;
  title: string;
  brand: string;
  reviewCount: number;
  rating: number;
  salesVelocity: number;
  listingAgeYears: number;
  hasAmazonChoiceBadge: boolean;
  hasBestSellerBadge: boolean;
  hasAplusContent: boolean;
  hasVideo: boolean;
  variationCount: number;
  sellerRatingPct: number;
  organicPosition: number;
  listingDifficulty: ListingDifficultyTier;
  moatExplanation: string;
}

export interface OverallRankingDifficulty {
  overallKeywordDifficulty: ListingDifficultyTier;
  topIncumbentMoatCount: number;
  vulnerablePositionsCount: number;
  auditedCompetitors: CompetitorRankingAudit[];
  recommendationSummary: string;
  formattedMatrixText: string;
}

/**
 * Audits a single competitor's organic ranking defensibility.
 */
export function auditCompetitorRankingSignals(
  listing: ScrapedListing,
  position: number = 1
): CompetitorRankingAudit {
  const reviewCount = listing.reviewCount || 0;
  const rating = listing.rating || 0;
  const velocity = listing.boughtPastMonth || 0;
  const listingAgeYears = listing.listingAgeYears || (reviewCount > 500 ? 5 : reviewCount > 100 ? 2 : 0.5);
  const badges = listing.badges || [];
  const hasAmazonChoiceBadge = badges.includes("Amazon's Choice");
  const hasBestSellerBadge = badges.includes("Best Seller");
  const hasAplusContent = listing.hasAplusContent ?? reviewCount > 150;
  const hasVideo = listing.hasVideo ?? reviewCount > 300;
  const variationCount = listing.variationCount || 1;
  const sellerRatingPct = listing.sellerRatingPct || 95;

  let difficulty: ListingDifficultyTier = 'MODERATE';
  let moatExplanation = '';

  if (reviewCount >= 500 && listingAgeYears >= 3 && (hasBestSellerBadge || hasAmazonChoiceBadge || velocity >= 300)) {
    difficulty = 'VERY HARD';
    moatExplanation = `Incumbent has a ${listingAgeYears}-year moat with ${reviewCount.toLocaleString()} reviews and high velocity (${velocity}/mo). Requires 6+ month launch ramp to challenge.`;
  } else if (reviewCount >= 200 || velocity >= 150) {
    difficulty = 'HARD';
    moatExplanation = `Established competitor with ${reviewCount} reviews and steady velocity. Difficult but reachable within 4–6 months.`;
  } else if (reviewCount >= 50 || hasAplusContent) {
    difficulty = 'MODERATE';
    moatExplanation = `Moderate competitor with ${reviewCount} reviews. Vulnerable to superior listing optimization and video content.`;
  } else {
    difficulty = 'EASY';
    moatExplanation = `Weak fundamentals (${reviewCount} reviews, neglected listing). Highly vulnerable to new entrant within 2–3 months.`;
  }

  return {
    asin: listing.asin,
    title: listing.title,
    brand: listing.brand || 'Generic',
    reviewCount,
    rating,
    salesVelocity: velocity,
    listingAgeYears,
    hasAmazonChoiceBadge,
    hasBestSellerBadge,
    hasAplusContent,
    hasVideo,
    variationCount,
    sellerRatingPct,
    organicPosition: position,
    listingDifficulty: difficulty,
    moatExplanation
  };
}

/**
 * Evaluates overall organic keyword difficulty across Page 1 competitors.
 */
export function calculateOverallRankingDifficulty(
  listings: ScrapedListing[]
): OverallRankingDifficulty {
  if (!listings || listings.length === 0) {
    return {
      overallKeywordDifficulty: 'MODERATE',
      topIncumbentMoatCount: 0,
      vulnerablePositionsCount: 0,
      auditedCompetitors: [],
      recommendationSummary: 'Insufficient data to compute ranking difficulty.',
      formattedMatrixText: 'No competitor data available.'
    };
  }

  const auditedCompetitors = listings.slice(0, 10).map((l, idx) => auditCompetitorRankingSignals(l, idx + 1));

  const veryHardCount = auditedCompetitors.filter(c => c.listingDifficulty === 'VERY HARD').length;
  const hardCount = auditedCompetitors.filter(c => c.listingDifficulty === 'HARD').length;
  const easyCount = auditedCompetitors.filter(c => c.listingDifficulty === 'EASY').length;

  let overallKeywordDifficulty: ListingDifficultyTier = 'MODERATE';
  let recommendationSummary = '';

  if (veryHardCount >= 4) {
    overallKeywordDifficulty = 'VERY HARD';
    recommendationSummary = 'Top page is controlled by entrenched incumbents. High review moats require substantial PPC budget and multi-month launch strategy.';
  } else if (veryHardCount >= 2 || hardCount >= 4) {
    overallKeywordDifficulty = 'HARD';
    recommendationSummary = 'Primary positions are guarded by established brands, but secondary positions (#4–10) are vulnerable to differentiated offerings.';
  } else if (easyCount >= 3) {
    overallKeywordDifficulty = 'EASY';
    recommendationSummary = 'Page 1 features multiple weak listings with low review counts. Excellent target for fast ranking.';
  } else {
    overallKeywordDifficulty = 'MODERATE';
    recommendationSummary = 'Balanced competition level. Differentiated positioning and optimized media can win organic rankings.';
  }

  const top1 = auditedCompetitors[0];
  const top2 = auditedCompetitors[1];

  const formattedMatrixText = `
RANKING DIFFICULTY ASSESSMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Overall Keyword Difficulty: ${overallKeywordDifficulty}

Top Competitor #1 (${top1?.brand || 'Incumbent'} - ASIN: ${top1?.asin || 'N/A'})
  • Difficulty: ${top1?.listingDifficulty || 'N/A'}
  • Reviews: ${top1?.reviewCount || 0} reviews | Rating: ${top1?.rating || 0}/5.0
  • Sales Velocity: ${top1?.salesVelocity || 0} units/month
  • Listing Moat: ${top1?.moatExplanation || 'N/A'}

Top Competitor #2 (${top2?.brand || 'Competitor'} - ASIN: ${top2?.asin || 'N/A'})
  • Difficulty: ${top2?.listingDifficulty || 'N/A'}
  • Reviews: ${top2?.reviewCount || 0} reviews | Rating: ${top2?.rating || 0}/5.0
  • Listing Moat: ${top2?.moatExplanation || 'N/A'}

Recommendation: ${recommendationSummary}
`.trim();

  return {
    overallKeywordDifficulty,
    topIncumbentMoatCount: veryHardCount + hardCount,
    vulnerablePositionsCount: easyCount,
    auditedCompetitors,
    recommendationSummary,
    formattedMatrixText
  };
}
