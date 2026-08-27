import { describe, it, expect } from "vitest";
import {
  generateSupplierRfqPackage,
  isIngestibleCategoryOrTitle
} from "../../src/services/alibabaSourcingEngine";

describe("Alibaba RFQ Generator & Sourcing Economics Engine", () => {

  describe("Category & Domain Classification", () => {
    it("correctly identifies Ingestible and Food categories and titles", () => {
      expect(isIngestibleCategoryOrTitle("Grocery & Gourmet Food", "Matcha Tea Powder")).toBe(true);
      expect(isIngestibleCategoryOrTitle("Health & Household", "Apigenin Powder 50g")).toBe(true);
      expect(isIngestibleCategoryOrTitle("Dietary Supplements", "Berberine Extract Capsules")).toBe(true);
      expect(isIngestibleCategoryOrTitle("Health & Household", "Electrolytes Drink Powder")).toBe(true);
    });

    it("correctly identifies Hardware and Durable categories and titles", () => {
      expect(isIngestibleCategoryOrTitle("Sports & Outdoors", "Aluminum Handle Grip")).toBe(false);
      expect(isIngestibleCategoryOrTitle("Home & Kitchen", "CNC Espresso Dosing Funnel")).toBe(false);
      expect(isIngestibleCategoryOrTitle("Tools & Home Improvement", "Magnetic Alignment Dock")).toBe(false);
    });
  });

  describe("Ingestible / Food RFQ Template Generation", () => {
    it("generates RFQ requesting COA, ISO/GMP, moisture-barrier specs, MOQ, and shelf-life stability tests", () => {
      const rfq = generateSupplierRfqPackage({
        productTitle: "Apigenin Pure Micronized Powder",
        category: "Health & Household",
        targetFobPriceUsd: 4.20,
        retailPriceUsd: 28.99,
        initialOrderQty: 1000,
        unitDimensionsCm: { length: 15, width: 10, height: 4 },
        unitWeightKg: 0.25,
        primaryMaterials: ["Botanical Extract Powder", "Foil Sachet"],
        packagingType: "Custom Color Gift Box + EVA"
      });

      expect(rfq.isIngestibleOrFood).toBe(true);

      // English RFQ assertions
      const eng = rfq.bilingualRfqTemplateEnglish;
      expect(eng).toContain("COA (Certificate of Analysis)");
      expect(eng).toContain("ISO 22000 / cGMP");
      expect(eng).toContain("Moisture-Barrier Packaging Specs");
      expect(eng).toContain("Minimum Order Quantity (MOQ)");
      expect(eng).toContain("Shelf-Life Stability");

      // Chinese RFQ assertions
      const cn = rfq.bilingualRfqTemplateChinese;
      expect(cn).toContain("COA (分析证明书)");
      expect(cn).toContain("ISO 22000 / cGMP");
      expect(cn).toContain("防潮包材规格");
      expect(cn).toContain("最小起订量 (MOQ)");
      expect(cn).toContain("保质期与稳定性测试");
    });
  });

  describe("Hardware RFQ Template Generation", () => {
    it("generates RFQ requesting CNC tolerances, alloy certs, custom tooling costs, and sample turnaround times", () => {
      const rfq = generateSupplierRfqPackage({
        productTitle: "CNC Aluminum Espresso Dosing Funnel",
        category: "Home & Kitchen",
        targetFobPriceUsd: 5.80,
        retailPriceUsd: 34.99,
        initialOrderQty: 1000,
        unitDimensionsCm: { length: 12, width: 12, height: 6 },
        unitWeightKg: 0.35,
        primaryMaterials: ["6061 Aerospace Aluminum"],
        packagingType: "Custom Color Gift Box + EVA"
      });

      expect(rfq.isIngestibleOrFood).toBe(false);

      // English RFQ assertions
      const eng = rfq.bilingualRfqTemplateEnglish;
      expect(eng).toContain("Precision CNC Tolerances");
      expect(eng).toContain("Material Alloy Certification");
      expect(eng).toContain("Tooling & Mold Fees");
      expect(eng).toContain("Sample Turnaround Time");

      // Chinese RFQ assertions
      const cn = rfq.bilingualRfqTemplateChinese;
      expect(cn).toContain("精密加工公差");
      expect(cn).toContain("材质与合金认证");
      expect(cn).toContain("模具与夹具费用");
      expect(cn).toContain("样品周期与交期");
    });
  });

  describe("Sourcing Economics & Freight Calculation", () => {
    it("calculates sea DDP freight by volume ($180–$260/CBM basis) and air DDP freight by weight ($6–$9/kg basis)", () => {
      const rfq = generateSupplierRfqPackage({
        productTitle: "Ergonomic Handle Grip",
        category: "Sports & Outdoors",
        targetFobPriceUsd: 5.00,
        retailPriceUsd: 29.99,
        initialOrderQty: 1000,
        unitDimensionsCm: { length: 20, width: 10, height: 5 },
        unitWeightKg: 0.40,
        primaryMaterials: ["Aluminum", "Silicone"],
        packagingType: "Custom Color Gift Box + EVA"
      });

      expect(rfq.freightEstimates.length).toBe(3);

      const standardSea = rfq.freightEstimates[0];
      const matsonSea = rfq.freightEstimates[1];
      const airExpress = rfq.freightEstimates[2];

      // Sea DDP pricing check: $210/CBM and $250/CBM are within $180-$260/CBM range
      expect(standardSea.ratePerCbmUsd).toBeGreaterThanOrEqual(180);
      expect(standardSea.ratePerCbmUsd).toBeLessThanOrEqual(260);
      expect(standardSea.rateFormatted).toContain("CBM");

      expect(matsonSea.ratePerCbmUsd).toBeGreaterThanOrEqual(180);
      expect(matsonSea.ratePerCbmUsd).toBeLessThanOrEqual(260);

      // Air DDP pricing check: $7.50/kg is within $6-$9/kg range
      expect(airExpress.ratePerKgUsd).toBeGreaterThanOrEqual(6.0);
      expect(airExpress.ratePerKgUsd).toBeLessThanOrEqual(9.0);
      expect(airExpress.rateFormatted).toContain("kg");

      // Check landed unit costs
      expect(rfq.totalLandedCostPerUnitSea).toBeGreaterThan(rfq.targetFobPriceUsd);
      expect(rfq.totalLandedCostPerUnitAir).toBeGreaterThan(rfq.totalLandedCostPerUnitSea);
      expect(rfq.netMarginAtLandedSea).toBeGreaterThan(0);
    });
  });

});
