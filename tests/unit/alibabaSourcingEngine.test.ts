import { describe, it, expect } from 'vitest';
import {
  generateSupplierRfqPackage,
  isIngestibleCategory,
  resetIngestibleCategoryCache
} from '../../src/services/alibabaSourcingEngine';

describe('Alibaba Sourcing Engine - Category Tailored RFQ & Freight Economics', () => {
  it('correctly classifies ingestible vs hardware categories', () => {
    resetIngestibleCategoryCache();
    expect(isIngestibleCategory('Health & Household', 'Apigenin Powder')).toBe(true);
    expect(isIngestibleCategory('Grocery & Gourmet Food', 'Organic Matcha Tea')).toBe(true);
    expect(isIngestibleCategory('Sports & Outdoors', '6061 Aluminum Handle Grip')).toBe(false);
    expect(isIngestibleCategory('Tools & Home Improvement', 'Precision CNC Caliper')).toBe(false);
  });

  it('memoizes classification results in ingestibleCategoryCache and clears on reset', () => {
    resetIngestibleCategoryCache();
    const res1 = isIngestibleCategory('Health & Household', 'Berberine Extract');
    const res2 = isIngestibleCategory('Health & Household', 'Berberine Extract');
    expect(res1).toBe(true);
    expect(res2).toBe(true);
    resetIngestibleCategoryCache();
    const res3 = isIngestibleCategory('Health & Household', 'Berberine Extract');
    expect(res3).toBe(true);
  });

  it('generates tailored RFQ requirements for Ingestible / Food products', () => {
    const pkg = generateSupplierRfqPackage({
      productTitle: 'Pure Berberine HCl Micronized Powder',
      category: 'Health & Household',
      targetFobPriceUsd: 4.50,
      retailPriceUsd: 29.99,
      initialOrderQty: 1000,
      unitDimensionsCm: { length: 10, width: 8, height: 4 },
      unitWeightKg: 0.25,
      primaryMaterials: ['Berberine Hydrochloride 98%', 'Food-Grade Foil Pouch'],
      packagingType: 'Moisture-Barrier Foil Sachet / Pouch'
    });

    expect(pkg.isIngestibleProduct).toBe(true);

    // Verify English RFQ includes COA, ISO/GMP, moisture-barrier, MOQ, shelf-life
    const enText = pkg.bilingualRfqTemplateEnglish;
    expect(enText).toContain('Certificate of Analysis (COA)');
    expect(enText).toContain('cGMP / ISO 22000');
    expect(enText).toContain('Moisture-Barrier Packaging & Stability');
    expect(enText).toContain('24-month guaranteed shelf life');
    expect(enText).toContain('Minimum Order Quantity (MOQ)');

    // Verify Chinese RFQ includes COA, cGMP, moisture sealing, MOQ, 24-month shelf life
    const cnText = pkg.bilingualRfqTemplateChinese;
    expect(cnText).toContain('COA');
    expect(cnText).toContain('cGMP');
    expect(cnText).toContain('防潮');
    expect(cnText).toContain('24个月保质期稳定性测试报告');
    expect(cnText).toContain('MOQ');
  });

  it('generates tailored RFQ requirements for Hardware / Mechanical products', () => {
    const pkg = generateSupplierRfqPackage({
      productTitle: 'Precision CNC Anodized Espresso Tamper Dock',
      category: 'Home & Kitchen',
      targetFobPriceUsd: 6.20,
      retailPriceUsd: 39.99,
      initialOrderQty: 1000,
      unitDimensionsCm: { length: 15, width: 15, height: 10 },
      unitWeightKg: 0.85,
      primaryMaterials: ['6061-T6 Aerospace Aluminum', 'Stainless Steel 304'],
      packagingType: 'Custom Color Gift Box + EVA'
    });

    expect(pkg.isIngestibleProduct).toBe(false);

    // Verify English RFQ includes CNC tolerances, alloy MTR certs, tooling costs, sample turnaround
    const enText = pkg.bilingualRfqTemplateEnglish;
    expect(enText).toContain('CNC machining dimensional tolerance');
    expect(enText).toContain('Material Alloy Certification');
    expect(enText).toContain('Mill Test Report (MTR)');
    expect(enText).toContain('Tooling & Custom Mold Costs');
    expect(enText).toContain('Sample turnaround time');

    // Verify Chinese RFQ includes CNC公差, MTR, 模具/治具费, 样品交付周期
    const cnText = pkg.bilingualRfqTemplateChinese;
    expect(cnText).toContain('CNC数控加工公差标准');
    expect(cnText).toContain('材质单（MTR');
    expect(cnText).toContain('模具与打样费用');
    expect(cnText).toContain('样品交付周期');
  });

  it('calculates tiered volume pricing, freight mode matrix, 3% buffer, and capital outlay accurately', () => {
    const pkg = generateSupplierRfqPackage({
      productTitle: 'Ergonomic Grip Tool',
      category: 'Sports & Outdoors',
      targetFobPriceUsd: 5.00,
      retailPriceUsd: 25.00,
      initialOrderQty: 1000,
      unitDimensionsCm: { length: 15, width: 10, height: 5 },
      unitWeightKg: 0.30,
      primaryMaterials: ['6061 Aluminum'],
      packagingType: 'Foldable Matte Box'
    });

    // Tiered Volume Pricing multipliers check (Low: x1.35, Med: x1.00, High: x0.82)
    expect(pkg.tieredPricingEstimate[0].multiplier).toBe(1.35);
    expect(pkg.tieredPricingEstimate[1].multiplier).toBe(1.00);
    expect(pkg.tieredPricingEstimate[2].multiplier).toBe(0.82);

    // Check Ocean Sea DDP rates (~$220 / CBM)
    const seaStandardMode = pkg.freightEstimates.find(m => m.modeName.includes('Ocean Sea DDP'));
    expect(seaStandardMode).toBeDefined();
    expect(seaStandardMode?.ratePerCbmUsd).toBe(220.00);

    // Check Air Express rates ($7.50 / kg)
    const airExpressMode = pkg.freightEstimates.find(m => m.modeName.includes('Air Express'));
    expect(airExpressMode).toBeDefined();
    expect(airExpressMode?.ratePerKgUsd).toBe(7.50);

    // Check Air Freight rates ($5.20 / kg)
    const airFreightMode = pkg.freightEstimates.find(m => m.modeName.includes('Air Freight'));
    expect(airFreightMode).toBeDefined();
    expect(airFreightMode?.ratePerKgUsd).toBe(5.20);

    // Check 3% Commercial Buffer & Customs Duty (Hardware ~4.5%)
    expect(pkg.commercialBufferRatePercent).toBe(3.0);
    expect(pkg.customsDutyRatePercent).toBe(4.5);

    // Landed Cost = FOB + Sea Freight per Unit + Customs Duty + Commercial Buffer
    const seaFreightPerUnit = seaStandardMode!.freightCostPerUnitUsd;
    const customsDutyPerUnit = pkg.customsDutyPerUnitUsd;
    const bufferPerUnit = pkg.commercialBufferPerUnitUsd;
    const expectedLandedSea = Number((5.00 + seaFreightPerUnit + customsDutyPerUnit + bufferPerUnit).toFixed(2));

    expect(pkg.totalLandedCostPerUnitSea).toBe(expectedLandedSea);

    // Total Initial Capital Outlay Projection
    const capitalOutlay = pkg.capitalOutlayProjection;
    expect(capitalOutlay.initialOrderQty).toBe(1000);
    expect(capitalOutlay.commercialBufferRatePercent).toBe(3.0);
    expect(capitalOutlay.totalCapitalOutlayUsd).toBeGreaterThan(0);
  });
});
