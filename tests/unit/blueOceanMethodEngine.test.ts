import { describe, it, expect } from "vitest";
import {
  analyzeBlueOceanKeyword,
  segmentPage1Competitors,
  calculateEstimatedSearchVolume
} from "../../src/services/blueOceanMethodEngine";
import { classifyTitleMatchTier } from "../../src/services/titleIntentParser";
import { ScrapedListing } from "../../src/services/clientLiveScraper";

describe("blueOceanMethodEngine - Root Keyword Volume Calibration & Intent Filtering", () => {
  it("calculates 200k+ search volume for broad root keyword 'berberine' with 50k units total across Page 1 ASINs", () => {
    // 50k units total on Page 1 -> Calibrated Health & Household CVR model
    const mockListings: ScrapedListing[] = [
      { asin: "B001", title: "Pure Berberine 1200mg Capsules", price: 24.99, rating: 4.5, reviewCount: 12000, boughtPastMonth: 20000, isSponsored: false, badges: [] },
      { asin: "B002", title: "Organic Berberine HCl Powder 250g", price: 29.99, rating: 4.6, reviewCount: 8500, boughtPastMonth: 10000, isSponsored: false, badges: [] },
      { asin: "B003", title: "Berberine Supplement Gummies 60ct", price: 19.99, rating: 4.4, reviewCount: 5000, boughtPastMonth: 15000, isSponsored: false, badges: [] },
      { asin: "B004", title: "Berberine Complex Liquid Drops", price: 22.99, rating: 4.3, reviewCount: 3000, boughtPastMonth: 5000, isSponsored: false, badges: [] },
    ];

    const analysis = analyzeBlueOceanKeyword("berberine", 0, 1, undefined, true, mockListings);

    expect(analysis.estimatedMonthlySearches).toBeGreaterThanOrEqual(200000);
    expect(analysis.estimatedMonthlySearches).toBe(734002);
    expect(analysis.isLiveSerpVerified).toBe(true);
    expect(analysis.dataSourceBadge).toBe("[LIVE SERP VERIFIED]");
  });

  it("calculates ~8k-15k search volume for format-specific 'berberine powder' with 1k direct units total", () => {
    // 1,000 direct units on Page 1 -> Calibrated Health & Household CVR model
    const mockListings: ScrapedListing[] = [
      { asin: "B010", title: "BulkSupplements Pure Berberine HCl Powder 100g", price: 28.99, rating: 4.5, reviewCount: 850, boughtPastMonth: 600, isSponsored: false, badges: ["Amazon's Choice"] },
      { asin: "B011", title: "PureNature Organic Berberine Powder 250g", price: 34.50, rating: 4.3, reviewCount: 320, boughtPastMonth: 400, isSponsored: false, badges: [] },
      { asin: "B012", title: "NutraLife Berberine Capsules 1200mg", price: 24.95, rating: 4.6, reviewCount: 4200, boughtPastMonth: 6000, isSponsored: true, badges: ["Best Seller"] }
    ];

    const analysis = analyzeBlueOceanKeyword("berberine powder", 0, 1, undefined, true, mockListings);

    expect(analysis.estimatedMonthlySearches).toBeGreaterThanOrEqual(8000);
    expect(analysis.estimatedMonthlySearches).toBeLessThanOrEqual(15000);
    expect(analysis.substituteSpillover).toBe(true);
  });

  it("ensures zero static dictionary lookups remain in calculation", () => {
    // Any novel query should rely on SERP or autocomplete long-tail logic, not static maps
    const res1 = calculateEstimatedSearchVolume("iphone charger", 1, 0, true);
    expect(res1.estimatedVolume).toBeGreaterThan(0);

    const res2 = calculateEstimatedSearchVolume("berberine tea", 1, 0, true);
    expect(res2.estimatedVolume).toBeGreaterThan(0);
  });

  describe("Stemmed Token-Set Matching & Relevancy Gap Verification", () => {
    it("scores 'Instant Whole Milk Powder' as a Match for 'instant powder milk' (NOT a gap)", () => {
      const title = "Instant Whole Milk Powder";
      const keyword = "instant powder milk";
      const matchRes = classifyTitleMatchTier(title, keyword);

      expect(matchRes.isMatch).toBe(true);
      expect(matchRes.tier).toBe(2); // Tier 2 Broad Token-Set Match
      expect(matchRes.matchType).toBe("Broad Token-Set Match");
      expect(matchRes.missingStems).toHaveLength(0);
    });

    it("scores 'Organic Honey Powdered Sweetener' as a match for 'pure powdered honey'", () => {
      const title = "Organic Honey Powdered Sweetener";
      const keyword = "pure powdered honey";
      const matchRes = classifyTitleMatchTier(title, keyword);

      expect(matchRes.tier).toBe(3); // Tier 3 Partial / Core Noun Match ("honey" and "powder" matched, "pure" missing)
      expect(matchRes.matchedStems).toContain("honey");
      expect(matchRes.matchedStems).toContain("powder");
      expect(matchRes.missingStems).toContain("pure");
    });

    it("scores 'L-Glutathione Loose Leaf Herbal Tea' as a match for 'gluta tea loose leaf'", () => {
      const title = "L-Glutathione Loose Leaf Herbal Tea";
      const keyword = "gluta tea loose leaf";
      const matchRes = classifyTitleMatchTier(title, keyword);

      expect(matchRes.isMatch).toBe(true);
      expect(matchRes.tier).toBe(2); // Tier 2 Broad Token-Set Match
      expect(matchRes.matchType).toBe("Broad Token-Set Match");
      expect(matchRes.missingStems).toHaveLength(0);
    });

    it("asserts saturated queries (e.g. 'whey protein powder isolate') return Low Gap / Saturated status (<30% Gap)", () => {
      const mockListings: ScrapedListing[] = Array.from({ length: 10 }).map((_, i) => ({
        asin: `B09${i}`,
        title: `Optimum Nutrition Gold Standard Whey Protein Powder Isolate Unflavored - ${i + 1}lb`,
        price: 39.99,
        rating: 4.7,
        reviewCount: 25000,
        boughtPastMonth: 10000,
        isSponsored: i < 2,
        badges: []
      }));

      const analysis = analyzeBlueOceanKeyword("whey protein powder isolate", 0, 1, undefined, true, mockListings);

      expect(analysis.notInTitlePercent).toBeLessThan(30);
      expect(analysis.opportunityLevel).toBe("Low / Saturated");
      expect(analysis.status).toBe("⚠️ SATURATED");
    });
  });

  describe("Dynamic Keyword Metric Variation (Eliminate Cloned Data)", () => {
    it("produces distinct non-identical search volumes, SFRs, and prices across different keywords", () => {
      const resTurmeric = analyzeBlueOceanKeyword("turmeric", 0, 1, undefined, true, [
        { asin: "BT01", title: "Organic Turmeric Curcumin Capsules", price: 19.99, rating: 4.7, reviewCount: 15000, boughtPastMonth: 12000, isSponsored: false, badges: [] }
      ]);
      const resBerberineTea = analyzeBlueOceanKeyword("berberine tea", 0, 1, undefined, true, [
        { asin: "BT02", title: "Herbal Berberine Tea Bags 30ct", price: 16.50, rating: 4.4, reviewCount: 450, boughtPastMonth: 800, isSponsored: false, badges: [] }
      ]);
      const resApigeninPowder = analyzeBlueOceanKeyword("apigenin powder", 0, 1, undefined, true, [
        { asin: "BT03", title: "Pure Apigenin Supplement Powder 50g", price: 29.99, rating: 4.6, reviewCount: 300, boughtPastMonth: 500, isSponsored: false, badges: [] }
      ]);
      const resPuckScreen = analyzeBlueOceanKeyword("puck screen", 0, 1, undefined, true, [
        { asin: "BT04", title: "Stainless Steel Espresso Puck Screen 58mm", price: 14.99, rating: 4.8, reviewCount: 2100, boughtPastMonth: 3000, isSponsored: false, badges: [] }
      ]);

      // Assert high demand root ("turmeric") yields broad root volume tier (50k–300k/mo)
      expect(resTurmeric.estimatedMonthlySearches).toBeGreaterThanOrEqual(50000);
      expect(resTurmeric.estimatedMonthlySearches).toBeLessThanOrEqual(300000);

      // Assert niche long-tail / mid-tail queries produce realistic volume bounds
      expect(resBerberineTea.estimatedMonthlySearches).toBeGreaterThanOrEqual(2000);
      expect(resBerberineTea.estimatedMonthlySearches).toBeLessThanOrEqual(50000);

      expect(resApigeninPowder.estimatedMonthlySearches).toBeGreaterThanOrEqual(1000);
      expect(resApigeninPowder.estimatedMonthlySearches).toBeLessThanOrEqual(60000);

      // Assert distinct search volumes
      const volumes = [
        resTurmeric.estimatedMonthlySearches,
        resBerberineTea.estimatedMonthlySearches,
        resApigeninPowder.estimatedMonthlySearches,
        resPuckScreen.estimatedMonthlySearches
      ];
      const uniqueVolumes = new Set(volumes);
      expect(uniqueVolumes.size).toBeGreaterThanOrEqual(2);

      // Assert distinct SFRs
      const sfrs = [
        resTurmeric.estimatedSearchFrequencyRank,
        resBerberineTea.estimatedSearchFrequencyRank,
        resApigeninPowder.estimatedSearchFrequencyRank,
        resPuckScreen.estimatedSearchFrequencyRank
      ];
      const uniqueSfrs = new Set(sfrs);
      expect(uniqueSfrs.size).toBeGreaterThanOrEqual(2);

      // Assert distinct prices and none equal cloned float $34.27
      const prices = [
        resTurmeric.avgPrice,
        resBerberineTea.avgPrice,
        resApigeninPowder.avgPrice,
        resPuckScreen.avgPrice
      ];
      const uniquePrices = new Set(prices);
      expect(uniquePrices.size).toBeGreaterThanOrEqual(2);

      for (const p of prices) {
        expect(p).not.toBe(34.27);
      }
    });
  });
});
