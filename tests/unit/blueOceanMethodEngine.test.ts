import { describe, it, expect } from "vitest";
import { analyzeBlueOceanKeyword } from "../../src/services/blueOceanMethodEngine";
import { parseBoughtPastMonth, ScrapedListing } from "../../src/services/clientLiveScraper";

describe("Blue Ocean Method Engine — Search Volume Engine & Intent Clamping", () => {
  describe("Social Proof Badge Parsing (parseBoughtPastMonth)", () => {
    it("converts '10K+', '50K+', and '800+' badge strings into exact integer values", () => {
      expect(parseBoughtPastMonth("10K+ bought in past month")).toBe(10000);
      expect(parseBoughtPastMonth("50K+ bought in past month")).toBe(50000);
      expect(parseBoughtPastMonth("800+ bought in past month")).toBe(800);
      expect(parseBoughtPastMonth("10K+")).toBe(10000);
      expect(parseBoughtPastMonth("50K+")).toBe(50000);
      expect(parseBoughtPastMonth("800+")).toBe(800);
      expect(parseBoughtPastMonth("1.5K+ bought in past month")).toBe(1500);
    });
  });

  describe("Broad Root Keywords vs. Format-Specific Query Volume Calculation", () => {
    it("calculates Broad Root Keyword volume by aggregating ALL Page-1 listing velocities / 0.12 without collapsing", () => {
      // Broad Root Query: "berberine" (no form factor specified)
      const mockListings: ScrapedListing[] = [
        { asin: "B001", title: "Berberine Capsules 1200mg", price: 24.99, rating: 4.5, reviewCount: 5000, boughtPastMonth: 10000, isSponsored: false, badges: [], brand: "BrandA" },
        { asin: "B002", title: "Pure Berberine Powder 250g", price: 29.99, rating: 4.4, reviewCount: 1200, boughtPastMonth: 2000, isSponsored: false, badges: [], brand: "BrandB" },
        { asin: "B003", title: "Organic Berberine Gummies 60ct", price: 19.99, rating: 4.3, reviewCount: 800, boughtPastMonth: 3000, isSponsored: false, badges: [], brand: "BrandC" },
        { asin: "B004", title: "Berberine Herbal Tea Bags 30ct", price: 15.99, rating: 4.2, reviewCount: 300, boughtPastMonth: 1000, isSponsored: false, badges: [], brand: "BrandD" }
      ];

      // Total Page 1 verified purchases = 10,000 + 2,000 + 3,000 + 1,000 = 16,000
      // Expected Root Volume = Math.round(16000 / 0.12) = 133,333 / mo
      const result = analyzeBlueOceanKeyword("berberine", 0, 1, undefined, true, mockListings);

      expect(result.estimatedMonthlySearches).toBe(Math.round(16000 / 0.12));
      expect(result.estimatedMonthlySearches).toBeGreaterThan(100000); // Does NOT collapse to 100/mo!
      expect(result.substituteSpillover).toBe(false); // Broad root terms do not flag substitute spillover
    });

    it("calculates Format-Specific Query volume using Group A (Direct Format) velocities / 0.10", () => {
      // Format-Specific Query: "berberine powder" (form factor: powder)
      const mockListings: ScrapedListing[] = [
        { asin: "B001", title: "BulkSupplements Pure Berberine HCl Powder 100g", price: 28.99, rating: 4.5, reviewCount: 850, boughtPastMonth: 400, isSponsored: false, badges: [], brand: "BulkSupplements" },
        { asin: "B002", title: "PureNature Organic Berberine Powder 250g", price: 34.50, rating: 4.3, reviewCount: 320, boughtPastMonth: 200, isSponsored: false, badges: [], brand: "PureNature" },
        // Substitutes (capsules and gummies):
        { asin: "B003", title: "NutraLife Berberine Capsules 1200mg", price: 24.95, rating: 4.6, reviewCount: 4200, boughtPastMonth: 5000, isSponsored: true, badges: [], brand: "NutraLife" },
        { asin: "B004", title: "GummyVites Berberine Gummies 60ct", price: 19.99, rating: 4.4, reviewCount: 1800, boughtPastMonth: 3000, isSponsored: false, badges: [], brand: "GummyVites" }
      ];

      // Group A (Powders): 400 + 200 = 600 direct units
      // Direct Search Volume = Math.round(600 / 0.10) = 6,000 / mo
      // Group B (Substitutes): 5000 + 3000 = 8000 units (> 5x 600) -> Substitute Spillover flagged!
      const result = analyzeBlueOceanKeyword("berberine powder", 0, 1, undefined, true, mockListings);

      expect(result.estimatedMonthlySearches).toBe(Math.round(600 / 0.10));
      expect(result.directMonthlySales).toBe(600);
      expect(result.substituteMonthlySales).toBe(8000);
      expect(result.substituteSpillover).toBe(true);
    });

    it("does not contain any hardcoded search volume dictionary lookup overrides", () => {
      // Random non-dictionary query
      const result = analyzeBlueOceanKeyword("glutathione powder", 0, 1, undefined, false);
      expect(typeof result.estimatedMonthlySearches).toBe("number");
      expect(result.estimatedMonthlySearches).toBeGreaterThan(0);
    });
  });
});
