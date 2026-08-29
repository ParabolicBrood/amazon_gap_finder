import { describe, it, expect } from "vitest";
import { calculateEstimatedSearchVolume, analyzeBlueOceanKeyword } from "../../src/services/blueOceanMethodEngine";
import { ScrapedListing } from "../../src/services/clientLiveScraper";
import {
  calculateSearchVolumeEstimate,
  calculatePriceElasticityFactor,
  getCategoryCalibrationProfile,
  calculateAbaVolumeFromSFR,
  calculateSFRFromAbaVolume,
  estimateSearchVolumeAdvanced
} from "../../src/services/searchVolumeEstimator";

describe("Search Volume Calibration (Helium 10 & ABA Benchmarks)", () => {
  it("calibrates broad root keywords using Page 1 purchase aggregation divided by calibrated CVR and click share (50k-300k+ searches/mo)", () => {
    const mockListings: ScrapedListing[] = [
      { asin: "B001", title: "Glutathione 500mg Capsules", price: 29.99, rating: 4.5, reviewCount: 5000, boughtPastMonth: 15000, isSponsored: false, badges: [] },
      { asin: "B002", title: "Pure Glutathione Powder 250g", price: 34.99, rating: 4.6, reviewCount: 3000, boughtPastMonth: 10000, isSponsored: false, badges: [] },
      { asin: "B003", title: "Glutathione Liposomal Drops 60ml", price: 24.99, rating: 4.4, reviewCount: 1200, boughtPastMonth: 5000, isSponsored: false, badges: [] },
    ];

    const analysis = analyzeBlueOceanKeyword("glutathione", 0, 1, undefined, true, mockListings);
    // Total Page 1 units = 15,000 + 10,000 + 5,000 = 30,000
    // Health & Household: CVR 11.0%, Click Share 72%, ASP $29.99 -> ~472,764 searches/mo
    expect(analysis.estimatedMonthlySearches).toBe(472764);
    expect(analysis.estimatedMonthlySearches).toBeGreaterThanOrEqual(50000);
    expect(analysis.isLiveSerpVerified).toBe(true);
  });

  it("calibrates format-specific queries using Group A direct format units divided by calibrated CVR and click share and computes spillover", () => {
    const mockListings: ScrapedListing[] = [
      { asin: "B010", title: "Gluta Tea Organic Detox Stick Packs", price: 22.99, rating: 4.3, reviewCount: 450, boughtPastMonth: 1000, isSponsored: false, badges: [] },
      { asin: "B011", title: "Standard Glutathione Capsules 500mg", price: 29.99, rating: 4.6, reviewCount: 8000, boughtPastMonth: 10000, isSponsored: false, badges: [] }
    ];

    const analysis = analyzeBlueOceanKeyword("gluta tea stick packs", 0, 1, undefined, true, mockListings);
    // Group A direct sales = 1000 -> Grocery & Gourmet Food CVR 14.5%, Click Share 68% -> 11,611
    expect(analysis.estimatedMonthlySearches).toBe(11611);
    expect(analysis.substituteSpillover).toBe(true);
  });

  it("calibrates keyword volume with log-power long-tail model and evidence badge", () => {
    const res = calculateEstimatedSearchVolume("iphone charger", 1, 0, true);
    expect(res.estimatedVolume).toBeGreaterThan(0);
    expect(res.calibrationBadge).toBe("Helium 10 / ABA Benchmark Calibrated");
  });

  it("calibrates mid-tail query volume using Log-Power formula", () => {
    const res = calculateEstimatedSearchVolume("carnivore electrolytes", 1, 0, true);
    expect(res.estimatedVolume).toBeGreaterThan(0);
    expect(res.volumeRangeFormatted).toMatch(/\d+.*–.*\d+.*\/ mo/);
    expect(res.calibrationBadge).toBe("Helium 10 / ABA Benchmark Calibrated");
  });

  it("formats volume ranges cleanly e.g. '18,000 – 24,000 / mo'", () => {
    const res = calculateEstimatedSearchVolume("apigenin powder", 1, 0, true);
    expect(res.volumeRangeFormatted).toContain("–");
    expect(res.volumeRangeFormatted).toContain("/ mo");
  });

  it("returns 0 volume for invalid gibberish keyword", () => {
    const res = calculateEstimatedSearchVolume("asdfghjklqwerty", 1, 0, false);
    expect(res.estimatedVolume).toBe(0);
    expect(res.sfrTier).toContain("Unindexed");
  });
});

describe("Enterprise Category Calibration & Price Elasticity", () => {
  it("retrieves empirical category calibration profiles correctly", () => {
    const grocery = getCategoryCalibrationProfile("Grocery & Gourmet Food");
    expect(grocery.baselineCVR).toBe(0.145);
    expect(grocery.page1ClickShare).toBe(0.68);
    expect(grocery.medianBenchmarkPrice).toBe(18.00);

    const health = getCategoryCalibrationProfile("Health & Household");
    expect(health.baselineCVR).toBe(0.110);
    expect(health.page1ClickShare).toBe(0.72);

    const tools = getCategoryCalibrationProfile("Tools & Home Improvement");
    expect(tools.baselineCVR).toBe(0.070);
    expect(tools.page1ClickShare).toBe(0.60);
  });

  it("calculates price elasticity multiplier gamma clamped between 0.55 and 1.45", () => {
    // Benchmark $25. ASP $120 -> (25/120)^0.35 = 0.578
    const highTicketFactor = calculatePriceElasticityFactor(120, 25);
    expect(highTicketFactor).toBeGreaterThanOrEqual(0.55);
    expect(highTicketFactor).toBeLessThan(0.70);

    // Sub-$15 impulse item -> ASP $10 vs Benchmark $25 -> (25/10)^0.35 = 1.376
    const lowTicketFactor = calculatePriceElasticityFactor(10, 25);
    expect(lowTicketFactor).toBeGreaterThan(1.20);
    expect(lowTicketFactor).toBeLessThanOrEqual(1.45);

    // Missing ASP -> gamma = 1.0
    expect(calculatePriceElasticityFactor(undefined, 25)).toBe(1.0);
  });

  it("supports multi-layer fallback hierarchy (Tier 1 live-badge-cvr, Tier 2 bsr-powerlaw, Tier 3 autocomplete-aba, Tier 4 csv-direct)", () => {
    // Tier 4: Direct CSV
    const csvEst = calculateSearchVolumeEstimate({ keyword: "coffee grinder", importedVolume: 42000 });
    expect(csvEst.provenanceTier).toBe("csv-direct");
    expect(csvEst.volumeP50).toBe(42000);
    expect(csvEst.confidenceScore).toBe(95);

    // Tier 1: Live badge CVR / Live SERP Purchases
    const liveEst = calculateSearchVolumeEstimate({ keyword: "coffee grinder", page1Purchases: 2500, category: "Home & Kitchen", observedASP: 32 });
    expect(liveEst.provenanceTier).toBe("live-serp-purchases");
    expect(liveEst.volumeP50).toBeGreaterThan(20000);

    // Tier 2: BSR Power law
    const bsrEst = calculateSearchVolumeEstimate({ keyword: "coffee grinder", bsrUnits: 1800, category: "Home & Kitchen" });
    expect(bsrEst.provenanceTier).toBe("bsr-powerlaw");

    // Tier 3: Autocomplete ABA
    const autoEst = calculateSearchVolumeEstimate({ keyword: "coffee grinder", autocompleteRank: 3 });
    expect(autoEst.provenanceTier).toBe("autocomplete-aba");
  });

  it("outputs structured statistical confidence intervals (P10, P50, P90)", () => {
    const res = estimateSearchVolumeAdvanced({ keyword: "organic berberine powder", category: "Health & Household", page1Purchases: 1200 });
    expect(res.searchVolumeEstimate.volumeP10).toBeLessThanOrEqual(res.searchVolumeEstimate.volumeP50);
    expect(res.searchVolumeEstimate.volumeP90).toBeGreaterThanOrEqual(res.searchVolumeEstimate.volumeP50);
    expect(res.searchVolumeEstimate.provenanceTier).toBe("live-serp-purchases");
  });

  it("converts between ABA Search Frequency Rank (SFR) and search volume using power-law equation", () => {
    // Volume_ABA = 3.2e7 * SFR^-0.72
    const vol10k = calculateAbaVolumeFromSFR(10000);
    expect(vol10k).toBeGreaterThan(40000);
    expect(vol10k).toBeLessThan(45000);

    const sfr = calculateSFRFromAbaVolume(vol10k);
    expect(Math.abs(sfr - 10000)).toBeLessThan(100);
  });

  it("satisfies lead quant calibration requirements for specific benchmark keywords", () => {
    const berberine = calculateSearchVolumeEstimate({ keyword: "berberine", autocompleteRank: 1 });
    // "berberine" (ground truth: 107,309 / mo; target: 93,000 – 120,000 / mo)
    expect(berberine.volumeP50).toBeGreaterThanOrEqual(93000);
    expect(berberine.volumeP50).toBeLessThanOrEqual(120000);

    const apigenin = calculateSearchVolumeEstimate({ keyword: "apigenin", autocompleteRank: 1 });
    // "apigenin" (ground truth: 120,801 / mo; target: 105,000 – 138,000 / mo)
    expect(apigenin.volumeP50).toBeGreaterThanOrEqual(105000);
    expect(apigenin.volumeP50).toBeLessThanOrEqual(138000);

    const chaiSyrup = calculateSearchVolumeEstimate({ keyword: "chai syrup", autocompleteRank: 1 });
    // "chai syrup" (ground truth: 11,270 / mo; target: 9,800 – 12,900 / mo)
    expect(chaiSyrup.volumeP50).toBeGreaterThanOrEqual(9800);
    expect(chaiSyrup.volumeP50).toBeLessThanOrEqual(12900);

    const berberineTea = calculateSearchVolumeEstimate({ keyword: "berberine tea", autocompleteRank: 1 });
    // "berberine tea" (ground truth: 2,406 / mo; target: 2,100 – 2,750 / mo)
    expect(berberineTea.volumeP50).toBeGreaterThanOrEqual(2100);
    expect(berberineTea.volumeP50).toBeLessThanOrEqual(2750);

    const apigeninTea = calculateSearchVolumeEstimate({ keyword: "apigenin tea", autocompleteRank: 1 });
    // "apigenin tea" (ground truth: <50 / mo; target: 0 – 350 / mo)
    expect(apigeninTea.volumeP50).toBeGreaterThanOrEqual(0);
    expect(apigeninTea.volumeP50).toBeLessThanOrEqual(350);

    const tangerinePwoder = calculateSearchVolumeEstimate({ keyword: "tangerine pwoder", autocompleteRank: 1 });
    // "tangerine pwoder" (ground truth: <100 / mo; target: 0 – 250 / mo)
    expect(tangerinePwoder.volumeP50).toBeGreaterThanOrEqual(0);
    expect(tangerinePwoder.volumeP50).toBeLessThanOrEqual(250);
  });

  it("verifies that NO two keywords with different SFRs share identical search volumes", () => {
    const testKeywords = [
      "berberine",
      "berberine powder",
      "apigenin tea",
      "tangerine tea",
      "creatine monohydrate",
      "magnesium glycinate",
      "glutathione",
      "matcha powder",
      "electrolyte powder",
      "ashwagandha capsules"
    ];

    const results = testKeywords.map(kw => calculateSearchVolumeEstimate({ keyword: kw }));
    const sfrSet = new Set(results.map(r => r.sfrEstimate));
    const volumeSet = new Set(results.map(r => r.volumeP50));

    expect(results.length).toBe(testKeywords.length);
    expect(sfrSet.size).toBe(testKeywords.length);
    expect(volumeSet.size).toBe(testKeywords.length);
  });
});
