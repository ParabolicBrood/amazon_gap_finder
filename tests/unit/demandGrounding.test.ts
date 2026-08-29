// tests/unit/demandGrounding.test.ts
import { describe, it, expect } from "vitest";
import {
  estimateSearchVolumeAdvanced,
  calculateSearchVolumeEstimate
} from "../../src/services/searchVolumeEstimator";
import { calculateViabilityScorecard } from "../../src/services/viabilityScorecardEngine";

describe("Demand Grounding & Quantitative Engine Refactor", () => {
  it("1. Asserts an unranked keyword with 0 Page-1 sales badges yields 0 search volume (< 50) and Viability Score <= 30 with status ❌ LOW DEMAND", () => {
    const searchRes = estimateSearchVolumeAdvanced({
      keyword: "nonexistent obscure product 123",
      page1Purchases: 0,
      isUnranked: true
    });

    expect(searchRes.likelyEstimate).toBeLessThan(50);
    expect(searchRes.likelyEstimate).toBe(0);
    expect(searchRes.searchVolumeEstimate.provenanceTier).toBe("unindexed-zero-volume");

    const scorecard = calculateViabilityScorecard({
      searchVolume: searchRes.likelyEstimate,
      sourceStream: searchRes.searchVolumeEstimate.provenanceTier,
      avgPrice: 24.99,
      notInTitlePercent: 80
    });

    expect(scorecard.overallScore).toBeLessThanOrEqual(30);
    expect(scorecard.opportunityTier).toBe("Low / Saturated");
    expect(scorecard.statusBadge).toBe("❌ LOW DEMAND");
  });

  it("2. Asserts a keyword with 2,000 aggregate Page-1 monthly sales produces realistic search volume (> 1,000/mo)", () => {
    const searchRes = estimateSearchVolumeAdvanced({
      keyword: "electrolyte powder mix",
      page1Purchases: 2000,
      category: "Health & Household",
      observedASP: 25.00
    });

    expect(searchRes.likelyEstimate).toBeGreaterThan(1000);
    expect(searchRes.searchVolumeEstimate.provenanceTier).toBe("live-serp-purchases");
    expect(searchRes.provenance.isObserved).toBe(true);
    expect(searchRes.provenance.classification).toBe("live serp sales velocity");
  });

  it("3. Asserts provenance tag is strictly populated on all results across all data streams", () => {
    // Stream A: Live SERP Purchases
    const serpRes = estimateSearchVolumeAdvanced({
      keyword: "creatine gummies",
      page1Purchases: 1500,
      category: "Health & Household"
    });
    expect(serpRes.searchVolumeEstimate.provenanceTier).toBe("live-serp-purchases");
    expect(serpRes.provenance).toBeDefined();
    expect(serpRes.provenance.sourceName).toContain("Amazon Live SERP Purchase Badges");

    // Stream B: Verified ABA Rank
    const abaRes = estimateSearchVolumeAdvanced({
      keyword: "magnesium glycinate",
      verifiedAbaRank: 2500,
      category: "Health & Household"
    });
    expect(abaRes.searchVolumeEstimate.provenanceTier).toBe("live-aba-verified");
    expect(abaRes.likelyEstimate).toBeGreaterThan(1000);
    expect(abaRes.provenance).toBeDefined();
    expect(abaRes.provenance.sourceName).toContain("Amazon Brand Analytics (ABA)");

    // Stream C: Unindexed Zero Volume
    const zeroRes = estimateSearchVolumeAdvanced({
      keyword: "random unranked text phrase",
      page1Purchases: 0,
      isUnranked: true
    });
    expect(zeroRes.searchVolumeEstimate.provenanceTier).toBe("unindexed-zero-volume");
    expect(zeroRes.likelyEstimate).toBe(0);
    expect(zeroRes.provenance).toBeDefined();
    expect(zeroRes.provenance.sourceName).toContain("Zero-Velocity Signal Engine");

    // Stream D: User CSV Direct Import
    const csvRes = estimateSearchVolumeAdvanced({
      keyword: "custom espresso tool",
      importedVolume: 4500
    });
    expect(csvRes.searchVolumeEstimate.provenanceTier).toBe("csv-direct");
    expect(csvRes.likelyEstimate).toBe(4500);
    expect(csvRes.provenance).toBeDefined();
    expect(csvRes.provenance.sourceName).toContain("User-Imported CSV");
  });
});
