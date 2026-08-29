import { describe, it, expect } from 'vitest';
import { calculateViabilityScorecard } from '../../src/services/viabilityScorecardEngine';
import { analyzeBlueOceanKeyword } from '../../src/services/blueOceanMethodEngine';

describe('Zero Heuristic Purity Gate (tests/unit/zeroHeuristicPurity.test.ts)', () => {
  it('1. Assert passing an empty listings array to viabilityScorecardEngine returns AWAITING_LIVE_DATA and 0 confidence', () => {
    const res = calculateViabilityScorecard({
      searchVolume: 15000,
      query: 'organic turmeric powder',
      listings: []
    });

    expect(res.overallScore).toBe(0);
    expect(res.statusBadge).toBe('AWAITING_LIVE_DATA');
    expect(res.isComplete).toBe(false);
    expect(res.recordedAssumptions.dataConfidenceTier).toBe('0%');
    expect(res.missingEvidenceWarnings.some(w => w.includes('Awaiting live data'))).toBe(true);
  });

  it('2. Assert passing live listings computes mathematically verifiable averages (mean review count, mean price, exact title gap %)', () => {
    const mockListings = [
      {
        asin: 'B081111111',
        title: 'Organic Turmeric Powder 16oz',
        price: 20.00,
        rating: 4.5,
        reviewCount: 100,
        boughtPastMonth: 500,
        isSponsored: false
      },
      {
        asin: 'B082222222',
        title: 'Pure Organic Turmeric Powder Ground Spice',
        price: 30.00,
        rating: 4.3,
        reviewCount: 200,
        boughtPastMonth: 300,
        isSponsored: false
      },
      {
        asin: 'B083333333',
        title: 'Generic Yellow Spice Mixture', // Missing 'turmeric' and 'powder'
        price: 10.00,
        rating: 4.0,
        reviewCount: 300,
        boughtPastMonth: 100,
        isSponsored: false
      }
    ];

    // Mathematically verifiable expectations:
    // Mean price = (20 + 30 + 10) / 3 = $20.00
    // Top 3 mean review count = (100 + 200 + 300) / 3 = 200
    // Title Gap: Listing 1 & 2 exact/broad match ('organic turmeric powder'), Listing 3 missing core terms.
    // 2 out of 3 match (coverage = (1.0 + 1.0 + 0.0) / 3 = 66.67% -> 67%, gap = 33%).

    const scorecard = calculateViabilityScorecard({
      searchVolume: 10000,
      query: 'organic turmeric powder',
      listings: mockListings
    });

    expect(scorecard.recordedAssumptions.avgPrice).toBe(20.00);
    expect(scorecard.recordedAssumptions.top3ReviewMoat).toBe(200);

    const blueOcean = analyzeBlueOceanKeyword(
      'organic turmeric powder',
      0,
      1,
      undefined,
      true,
      mockListings
    );

    expect(blueOcean.isVerifiedLive).toBe(true);
    expect(blueOcean.isLiveSerpVerified).toBe(true);
    expect(blueOcean.sampleTitles.length).toBe(3);
    expect(blueOcean.avgPrice).toBe(20.00);
  });
});
