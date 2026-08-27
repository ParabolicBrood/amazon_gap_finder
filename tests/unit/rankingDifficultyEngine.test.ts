import { describe, it, expect } from 'vitest';
import { auditCompetitorRankingSignals, calculateOverallRankingDifficulty } from '../../src/services/rankingDifficultyEngine';
import { ScrapedListing } from '../../src/services/clientLiveScraper';

describe('Ranking Difficulty Engine', () => {
  it('should rank BulkSupplements as VERY HARD due to 1200+ reviews and 5+ year moat', () => {
    const listing: ScrapedListing = {
      asin: 'B09ABC1234',
      title: 'BulkSupplements Pure Berberine HCl Powder 100g',
      price: 34.00,
      rating: 4.6,
      reviewCount: 1247,
      boughtPastMonth: 400,
      isSponsored: false,
      badges: ["Best Seller", "Amazon's Choice"],
      brand: 'BulkSupplements',
      hasAplusContent: true,
      hasVideo: true,
      listingAgeYears: 7
    };

    const audit = auditCompetitorRankingSignals(listing, 1);
    expect(audit.listingDifficulty).toBe('VERY HARD');
    expect(audit.moatExplanation).toContain('7-year moat');
  });

  it('should rank an unknown seller with low reviews as EASY', () => {
    const listing: ScrapedListing = {
      asin: 'B08XYZ9876',
      title: 'Generic Berberine Extract',
      price: 28.00,
      rating: 4.1,
      reviewCount: 35,
      boughtPastMonth: 20,
      isSponsored: false,
      badges: [],
      brand: 'Generic',
      hasAplusContent: false,
      hasVideo: false,
      listingAgeYears: 0.5
    };

    const audit = auditCompetitorRankingSignals(listing, 5);
    expect(audit.listingDifficulty).toBe('EASY');
    expect(audit.moatExplanation).toContain('Weak fundamentals');
  });

  it('should calculate overall keyword difficulty across Page 1 listings', () => {
    const listings: ScrapedListing[] = [
      { asin: 'B091', title: 'BulkSupplements Powder', price: 34, rating: 4.6, reviewCount: 1200, boughtPastMonth: 400, isSponsored: false, badges: ["Best Seller"], brand: 'BulkSupplements' },
      { asin: 'B092', title: 'PureNature Powder', price: 30, rating: 4.2, reviewCount: 80, boughtPastMonth: 50, isSponsored: false, badges: [], brand: 'PureNature' },
      { asin: 'B093', title: 'Generic Powder', price: 25, rating: 3.9, reviewCount: 20, boughtPastMonth: 10, isSponsored: false, badges: [], brand: 'Generic' }
    ];

    const overall = calculateOverallRankingDifficulty(listings);
    expect(['VERY HARD', 'HARD', 'MODERATE', 'EASY']).toContain(overall.overallKeywordDifficulty);
    expect(overall.auditedCompetitors.length).toBe(3);
  });
});
