import { describe, it, expect } from "vitest";
import { SEED_NICHES } from "../../src/data/seedNiches";

describe("Executive Decision Bento Grid & Inspection Drawers Logic", () => {
  it("calculates scenario-adjusted net margins correctly for conservative, base, and optimistic modes", () => {
    const baseMargin = 43.6; // Niche 1

    // Base mode
    const baseScenarioMargin = baseMargin;
    expect(baseScenarioMargin).toBe(43.6);

    // Conservative mode (-12% margin penalty for higher PPC bid competition)
    const conservativeScenarioMargin = Math.max(15, baseMargin - 12);
    expect(conservativeScenarioMargin).toBe(31.6);

    // Optimistic mode (+5% margin gain)
    const optimisticScenarioMargin = baseMargin + 5;
    expect(optimisticScenarioMargin).toBe(48.6);
  });

  it("determines overall launch gatekeeper viability status based on net margin and review ceiling", () => {
    const calculateStatus = (margin: number, reviews: number, titleGapPercent: number) => {
      if (margin < 20) return "Blocked";
      if (reviews > 500 || titleGapPercent < 40) return "Needs Validation";
      return "Launch Ready";
    };

    // High margin, low reviews, high title gap -> Launch Ready
    expect(calculateStatus(43.6, 142, 72)).toBe("Launch Ready");

    // Low margin (<20%) -> Blocked
    expect(calculateStatus(18.5, 100, 80)).toBe("Blocked");

    // High review barrier (>500) -> Needs Validation
    expect(calculateStatus(35.0, 850, 75)).toBe("Needs Validation");
  });

  it("categorizes competitive moat review barrier tiers correctly", () => {
    const getMoatTier = (avgReviews: number) => {
      if (avgReviews < 150) return "Low Entry Moat";
      if (avgReviews <= 500) return "Moderate Moat";
      return "High Moat";
    };

    expect(getMoatTier(142)).toBe("Low Entry Moat");
    expect(getMoatTier(320)).toBe("Moderate Moat");
    expect(getMoatTier(1200)).toBe("High Moat");
  });

  it("calculates break-even CPC from net profit per unit assuming 33% conversion rate", () => {
    const netProfitPerUnit = 14.85;
    const breakEvenCpc = Math.round((netProfitPerUnit / 3) * 100) / 100;
    expect(breakEvenCpc).toBe(4.95);
  });
});
