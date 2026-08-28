// tests/unit/marketplaceLocalization.test.ts
import { describe, it, expect } from 'vitest';
import {
  getMarketplaceConfig,
  calculateCategoryReferralFee,
  calculateFbaPickPackFee,
  evaluateScenario,
  UnitEconomicsAssumptions
} from '../../src/services/unitEconomicsEngine';
import { getCategorySearchAlias } from '../../src/services/autopilotHunterEngine';
import { formatCurrency } from '../../src/utils/sanitizeText';

describe('Multi-Marketplace Localization & Tax Calibration Engine', () => {
  it('1. Returns accurate marketplace configurations for US, UK, DE, and CA', () => {
    const us = getMarketplaceConfig('US');
    expect(us.currency).toBe('USD');
    expect(us.currencySymbol).toBe('$');
    expect(us.isVatInclusive).toBe(false);
    expect(us.vatRatePct).toBe(0);
    expect(us.aliases.health).toBe('i=hpc');

    const uk = getMarketplaceConfig('UK');
    expect(uk.currency).toBe('GBP');
    expect(uk.currencySymbol).toBe('£');
    expect(uk.isVatInclusive).toBe(true);
    expect(uk.vatRatePct).toBe(20.0);
    expect(uk.digitalServicesTaxPct).toBe(2.0);
    expect(uk.aliases.health).toBe('i=drugstore');

    const de = getMarketplaceConfig('DE');
    expect(de.currency).toBe('EUR');
    expect(de.currencySymbol).toBe('€');
    expect(de.isVatInclusive).toBe(true);
    expect(de.vatRatePct).toBe(19.0);
    expect(de.aliases.health).toBe('i=drugstore');

    const ca = getMarketplaceConfig('CA');
    expect(ca.currency).toBe('CAD');
    expect(ca.currencySymbol).toBe('CAD $');
    expect(ca.isVatInclusive).toBe(false);
    expect(ca.aliases.health).toBe('i=hpc');
  });

  it('2. Resolves marketplace-specific search aliases correctly', () => {
    expect(getCategorySearchAlias('Health & Household', 'US')).toBe('hpc');
    expect(getCategorySearchAlias('Health & Household', 'UK')).toBe('drugstore');
    expect(getCategorySearchAlias('Health & Household', 'DE')).toBe('drugstore');
    expect(getCategorySearchAlias('Health & Household', 'CA')).toBe('hpc');
    expect(getCategorySearchAlias('Grocery & Gourmet Food', 'UK')).toBe('grocery');
  });

  it('3. Calculates localized referral fees and regional FBA pick & pack tiers', () => {
    // US Pick & Pack fee (lbs/oz)
    const usFba = calculateFbaPickPackFee(0.85, { length: 9, width: 6, height: 2.5 }, 'US');
    expect(usFba.fee).toBe(3.86);

    // UK Pick & Pack fee (kg/g)
    const ukFba = calculateFbaPickPackFee(0.40, { length: 20, width: 15, height: 5 }, 'UK');
    expect(ukFba.fee).toBe(3.00);

    // DE Pick & Pack fee (kg/g)
    const deFba = calculateFbaPickPackFee(0.40, { length: 20, width: 15, height: 5 }, 'DE');
    expect(deFba.fee).toBe(3.60);

    // CA Pick & Pack fee (lbs)
    const caFba = calculateFbaPickPackFee(0.85, { length: 9, width: 6, height: 2.5 }, 'CA');
    expect(caFba.fee).toBe(4.50);
  });

  it('4. Computes 20% UK VAT, 19% German MwSt, and Digital Services Tax', () => {
    const ukAssumptions: UnitEconomicsAssumptions = {
      productTitle: 'Organic Electrolytes Stick Pack',
      category: 'Health & Household',
      marketplace: 'UK',
      currency: 'GBP',
      retailPrice: 24.00,
      discountOrCouponPct: 0,
      cogsFOB: 3.50,
      inspectionRatePerUnit: 0.15,
      defectScrapAllowancePct: 2.0,
      packagingCost: 0.30,
      prepFee: 0.10,
      weightLbs: 0.40, // 0.40 kg in UK metric
      dimensions: { length: 20, width: 15, height: 5 },
      inboundShippingRatePerLb: 1.80,
      dutyTariffPct: 5.0,
      inboundPlacementFee: 0.25,
      monthlyStorageFeePerUnit: 0.15,
      removalDisposalBufferPerUnit: 0.05,
      returnRatePct: 2.5,
      returnProcessingCost: 1.20,
      targetPpcCpc: 0.65,
      targetConversionRatePct: 15.0,
      targetTacosPct: 10.0,
      inventoryFinancingInterestPct: 8.0,
      initialOrderQty: 500,
      monthlySalesVolume: 400
    };

    const ukScenario = evaluateScenario(ukAssumptions, 'base');

    // 20% VAT baked into £24.00 retail price = £24.00 * (20 / 120) = £4.00
    expect(ukScenario.vatAmount).toBe(4.00);

    // Digital Services Tax: 2% of Amazon Referral & Fulfillment Fees
    expect(ukScenario.digitalServicesTaxAmount).toBeGreaterThan(0);

    const deAssumptions: UnitEconomicsAssumptions = {
      ...ukAssumptions,
      marketplace: 'DE',
      currency: 'EUR',
      retailPrice: 23.80 // 19% MwSt = 23.80 * (19 / 119) = 3.80
    };

    const deScenario = evaluateScenario(deAssumptions, 'base');
    expect(deScenario.vatAmount).toBe(3.80);
    expect(deScenario.digitalServicesTaxAmount).toBe(0);
  });

  it('5. Formats localized currency values properly without Bleeding USD assumptions', () => {
    expect(formatCurrency(29.99, 'N/A', 'US')).toBe('$29.99');
    expect(formatCurrency(24.00, 'N/A', 'UK')).toBe('£24.00');
    expect(formatCurrency(19.50, 'N/A', 'DE')).toBe('€19.50');
    expect(formatCurrency(34.99, 'N/A', 'CA')).toBe('CAD $34.99');
  });
});
