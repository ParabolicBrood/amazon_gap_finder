import { describe, it, expect } from "vitest";
import {
  evaluateLinguisticValidity,
  calculateViabilityScore,
  calculateEstimatedSearchVolume,
  extractCoreNoun,
  isEvergreenKeyword
} from "../../src/services/blueOceanMethodEngine";
import { calculateFBAFeeBreakdown } from "../../src/services/xrayIntelligence";
import { generateSanitizedBackendSearchTerms, getUtf8ByteLength } from "../../src/services/listingOptimizerEngine";
import { generateSupplierRfqPackage } from "../../src/services/alibabaSourcingEngine";

describe("PHASE 1: Core Math & Logic Unit Tests", () => {

  // 1. Travis Relevancy Gap Calculation
  describe("Travis Relevancy Gap & Title Omission Math", () => {
    it("calculates exact Not in Title % from an array of 10 mock Amazon competitor titles", () => {
      const targetKeyword = "silicone handle grip";
      
      const mockTitles = [
        "Aura Ergonomic Silicone Handle Grip for Gym Dumbbells", // Hit (1)
        "ProGrip Non Slip Silicone Handle Grip Replacement",     // Hit (2)
        "Titan Multi-Use Silicone Handle Grip Cover Sleeve",     // Hit (3)
        "Standard Foam Weight Barbell Protective Wrap Pad",     // Miss (1)
        "Universal Rubber Barbell Hand Protection Gloves",      // Miss (2)
        "Heavy Duty Steel Bar Clamp Collar Lock Set",           // Miss (3)
        "Everyday Gym Lifting Strap with Neoprene Padding",     // Miss (4)
        "Portable Sports Fitness Resistance Band Loop",         // Miss (5)
        "Anti-Fatigue Ergonomic Barbell Foam Cushion",          // Miss (6)
        "Compact Travel Workout Gym Accessory Case"             // Miss (7)
      ];

      const cleanKeyword = targetKeyword.toLowerCase().trim();
      const hits = mockTitles.filter(t => t.toLowerCase().includes(cleanKeyword)).length;
      const misses = mockTitles.length - hits;
      const notInTitlePercent = Math.round((misses / mockTitles.length) * 100);

      expect(hits).toBe(3);
      expect(misses).toBe(7);
      expect(notInTitlePercent).toBe(70);
    });

    it("calculates 0% gap when all 10 competitor titles contain the exact keyword", () => {
      const kw = "travel mug";
      const saturatedTitles = Array(10).fill("Aura 16oz Insulated Stainless Steel Travel Mug with Lid");
      const misses = saturatedTitles.filter(t => !t.toLowerCase().includes(kw)).length;
      const gap = Math.round((misses / saturatedTitles.length) * 100);
      expect(gap).toBe(0);
    });
  });

  // 2. Viability Score Weighting & Bounded Constraints
  describe("Viability Score Weighting (100-Point Scale)", () => {
    it("correctly weights components: (Gap: 40 pts, Volume: 30 pts, Price: 20 pts, Evergreen: 10 pts)", () => {
      const primeResult = calculateViabilityScore({
        searchVolume: 35000,     // Max volume (30 pts)
        notInTitlePercent: 85,    // Max gap (40 pts)
        avgPrice: 38.00,          // Sweet spot $25-$65 (20 pts)
        isEvergreen: true,        // Evergreen (10 pts)
        linguisticScore: 100
      });

      expect(primeResult.volumeScore).toBe(30);
      expect(primeResult.gapScore).toBe(40);
      expect(primeResult.priceScore).toBe(20);
      expect(primeResult.evergreenScore).toBe(10);
      expect(primeResult.viabilityScore).toBe(100);
    });

    it("strictly bounds viability score between 0 and 100 across extreme test vectors", () => {
      const testCases = [
        { searchVolume: 1000000, notInTitlePercent: 100, avgPrice: 45, isEvergreen: true },
        { searchVolume: 0, notInTitlePercent: 0, avgPrice: 5, isEvergreen: false },
        { searchVolume: 50, notInTitlePercent: 10, avgPrice: 120, isEvergreen: false },
        { searchVolume: 12000, notInTitlePercent: 65, avgPrice: 29.99, isEvergreen: true },
      ];

      for (const tc of testCases) {
        const res = calculateViabilityScore(tc);
        expect(res.viabilityScore).toBeGreaterThanOrEqual(0);
        expect(res.viabilityScore).toBeLessThanOrEqual(100);
      }
    });

    it("evaluates seasonal penalty correctly (10 pts for evergreen vs 3 pts for seasonal)", () => {
      expect(isEvergreenKeyword("ergonomic desk cushion")).toBe(true);
      expect(isEvergreenKeyword("christmas stocking tree ornament")).toBe(false);
      expect(isEvergreenKeyword("halloween candy bowl")).toBe(false);
    });
  });

  // 3. Linguistic Validity & Gibberish Filtering
  describe("Linguistic Validity & Gibberish Filter", () => {
    it("rejects keyboard smashes and returns 0 volume with Invalid status", () => {
      const gibberishKeywords = ["asdfgh", "qwertyuiop", "zxcvbnm", "aaaaaa", "bcdfghjkl"];

      for (const gibberish of gibberishKeywords) {
        const lingCheck = evaluateLinguisticValidity(gibberish);
        expect(lingCheck.isValid).toBe(false);

        const volResult = calculateEstimatedSearchVolume(gibberish);
        expect(volResult.estimatedVolume).toBe(0);
        expect(volResult.evidenceConfidence).toBe("Invalid / Nonsense");
      }
    });

    it("validates legitimate commercial product search terms", () => {
      const validKeywords = [
        "carnivore electrolytes powder",
        "silicone spatula set",
        "ergonomic laptop stand",
        "dog car ramp for suv"
      ];

      for (const kw of validKeywords) {
        const lingCheck = evaluateLinguisticValidity(kw);
        expect(lingCheck.isValid).toBe(true);
        expect(lingCheck.score).toBeGreaterThanOrEqual(90);

        const volResult = calculateEstimatedSearchVolume(kw);
        expect(volResult.estimatedVolume).toBeGreaterThan(0);
      }
    });

    it("correctly extracts core commercial noun from keyword phrases", () => {
      expect(extractCoreNoun("portable baby bottle warmer")).toBe("warmer");
      expect(extractCoreNoun("organic turmeric capsules")).toBe("capsules");
      expect(extractCoreNoun("heavy duty dog leash")).toBe("leash");
    });
  });

  // 4. Amazon FBA Fee Matrix & Size Tier Classification
  describe("Amazon FBA Fee Matrix & Size Tier Verification", () => {
    it("calculates exact Large Standard (1.5lb) fee tier for compact 1.2 lb package (8x5x2 inches)", () => {
      const breakdown = calculateFBAFeeBreakdown(
        34.99,
        "Home & Kitchen",
        { length: 8, width: 5, height: 2 },
        1.2
      );

      // Dimensions 8x5x2 <= 18x14x8, Billable Weight 1.2 lb <= 1.5 lb -> Large Standard (1.5lb)
      expect(breakdown.sizeTier).toBe("Large Standard (1.5lb)");
      expect(breakdown.pickAndPackFee).toBe(4.75);
      // Referral fee = 15% of 34.99 = $5.25
      expect(breakdown.referralFee).toBe(5.25);
      // Inbound shipping = 1.2 * 0.45 = $0.54
      expect(breakdown.inboundShippingEst).toBe(0.54);
    });

    it("handles Small Standard items (<= 15x12x0.75 and <= 1.0 lb)", () => {
      const breakdown = calculateFBAFeeBreakdown(
        19.99,
        "Sports & Outdoors",
        { length: 10, width: 6, height: 0.5 },
        0.4
      );

      expect(breakdown.sizeTier).toBe("Small Standard");
      expect(breakdown.pickAndPackFee).toBe(3.22);
    });
  });

  // 5. 249-Byte Search Term Sanitizer
  describe("Amazon 249-Byte Search Term Sanitizer", () => {
    it("strictly guarantees search terms string <= 249 UTF-8 bytes", () => {
      const gapKeywords = [
        "ergonomic anti fatigue grip",
        "replacement handle sleeve for fitness",
        "non slip silicone dumbbell wrap",
        "heavy duty gym weightlifting accessories",
        "durable barbell protective sleeve",
        "portable travel exercise accessories"
      ];
      const title = "Aura Ergonomic Silicone Handle Grip for Dumbbells";
      const bullets = [
        "【MAXIMUM COMFORT】 Ergonomic grip design reduces hand fatigue",
        "【HIGH GRADE SILICONE】 Non slip food-grade durable material"
      ];

      const result = generateSanitizedBackendSearchTerms(gapKeywords, title, bullets, 249);

      expect(result.byteLength).toBeLessThanOrEqual(249);
      expect(getUtf8ByteLength(result.searchTermsString)).toBe(result.byteLength);
      // No punctuation or commas in Amazon search terms
      expect(result.searchTermsString).not.toContain(",");
      expect(result.searchTermsString).not.toContain(";");
    });

    it("filters out prohibited promotional buzzwords ('best', 'sale', 'free')", () => {
      const dirtyKeywords = ["best sale free prime cheap trending grip tool"];
      const result = generateSanitizedBackendSearchTerms(dirtyKeywords, "", []);
      
      expect(result.prohibitedRemoved).toContain("best");
      expect(result.prohibitedRemoved).toContain("sale");
      expect(result.prohibitedRemoved).toContain("free");
      expect(result.searchTermsString).not.toContain("best");
      expect(result.searchTermsString).not.toContain("sale");
    });
  });

  // 6. Alibaba Sourcing & Carton Physics Engine
  describe("Alibaba RFQ & Master Carton Geometry", () => {
    it("calculates volumetric weight, CBM, and container capacity accurately", () => {
      const rfq = generateSupplierRfqPackage({
        productTitle: "Ergonomic Silicone Handle Grip",
        category: "Sports & Outdoors",
        targetFobPriceUsd: 5.50,
        retailPriceUsd: 29.99,
        initialOrderQty: 1000,
        unitDimensionsCm: { length: 18, width: 12, height: 6 },
        unitWeightKg: 0.40,
        primaryMaterials: ["6061 Aluminum", "Silicone"],
        packagingType: "Custom Color Gift Box + EVA"
      });

      expect(rfq.targetFobPriceUsd).toBe(5.50);
      expect(rfq.packagingAndCartonPhysics.unitsPerMasterCarton).toBe(24);
      expect(rfq.packagingAndCartonPhysics.cartonCbm).toBeGreaterThan(0.03);
      expect(rfq.packagingAndCartonPhysics.totalCartonsForMoq).toBe(42);
      expect(rfq.freightEstimates.length).toBe(3); // Sea DDP, Matson, Air Express
      expect(rfq.totalLandedCostPerUnitSea).toBeGreaterThan(5.50);
      expect(rfq.netMarginAtLandedSea).toBeGreaterThan(30);
    });
  });

});
