// tests/unit/autonomousBrandPurge.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import {
  detectBrandInKeyword,
  extractBrandsFromSerp,
  clearDiscoveredBrandRegistry,
  getDiscoveredBrands
} from '../../src/services/brandIntelligenceEngine';
import { analyzeBlueOceanKeyword } from '../../src/services/blueOceanMethodEngine';
import { estimateSearchVolumeAdvanced } from '../../src/services/searchVolumeEstimator';
import { evaluatePathBRegulatoryGate } from '../../src/services/pathBRegulatoryFilter';

describe('Autonomous Dynamic Brand Detection & Trademark Purge System', () => {
  beforeEach(() => {
    clearDiscoveredBrandRegistry();
  });

  it('1. Assert "carnivore electrolytes lmnt" is autonomously flagged as branded (brand: "lmnt") and discarded from Prime Gaps', () => {
    const brandDet = detectBrandInKeyword('carnivore electrolytes lmnt');
    expect(brandDet.isBranded).toBe(true);
    expect(brandDet.brand).toBe('lmnt');
    expect(brandDet.genericKeywordCandidate).toBe('carnivore electrolytes');

    const analysis = analyzeBlueOceanKeyword('carnivore electrolytes lmnt');
    expect(analysis.viabilityScore).toBeLessThanOrEqual(20);
    expect(analysis.opportunityLevel).not.toBe('Prime Gap');
    expect(analysis.opportunityLevel).not.toBe('Strong Opportunity');
    expect(analysis.status).toContain('TRADEMARK');
    expect(analysis.details).toContain('lmnt');
  });

  it('2. Assert "berberine tea dr berg" is dynamically flagged via influencer/doctor pattern (brand: "dr berg") with Viability <= 20', () => {
    const brandDet = detectBrandInKeyword('berberine tea dr berg');
    expect(brandDet.isBranded).toBe(true);
    expect(brandDet.brand).toBe('dr berg');
    expect(brandDet.brandType).toBe('influencer_doctor');

    const analysis = analyzeBlueOceanKeyword('berberine tea dr berg');
    expect(analysis.viabilityScore).toBeLessThanOrEqual(20);
    expect(analysis.opportunityLevel).not.toBe('Prime Gap');
    expect(analysis.details).toContain('dr berg');
  });

  it('3. Assert generic keywords ("organic inulin powder", "apigenin powder", "glycine pure powder") pass as clean non-branded candidates (isBranded: false)', () => {
    const genericKw1 = detectBrandInKeyword('organic inulin powder');
    expect(genericKw1.isBranded).toBe(false);

    const genericKw2 = detectBrandInKeyword('apigenin powder');
    expect(genericKw2.isBranded).toBe(false);

    const genericKw3 = detectBrandInKeyword('glycine pure powder');
    expect(genericKw3.isBranded).toBe(false);

    const analysis = analyzeBlueOceanKeyword('organic inulin powder');
    expect(analysis.details).not.toContain('TRADEMARK RESTRICTED');
  });

  it('4. Assert brand registry dynamically learns new brand names from simulated SERP store attributes without requiring manual code edits', () => {
    expect(getDiscoveredBrands()).not.toContain('zenithcraft');

    // Simulate SERP listings with store attribute / Visit store link
    const simulatedSerp = [
      { title: 'ZenithCraft Premium Electrolyte Powder 500g', storeName: 'Visit the ZenithCraft Store', boughtPastMonth: 1200 },
      { title: 'ZenithCraft Hydration Mix Lemon Lime', storeName: 'ZenithCraft Store', boughtPastMonth: 800 }
    ];

    const extracted = extractBrandsFromSerp(simulatedSerp);
    expect(extracted).toContain('ZenithCraft');
    expect(getDiscoveredBrands()).toContain('zenithcraft');

    // Now detect brand in new phrase referencing the newly learned brand
    const brandDet = detectBrandInKeyword('zenithcraft electrolyte powder');
    expect(brandDet.isBranded).toBe(true);
    expect(brandDet.brand).toBe('zenithcraft');
    expect(brandDet.brandType).toBe('serp_registered');

    const analysis = analyzeBlueOceanKeyword('zenithcraft electrolyte powder');
    expect(analysis.viabilityScore).toBeLessThanOrEqual(20);
    expect(analysis.details).toContain('zenithcraft');
  });

  it('5. Assert search volume estimator isolates branded navigational volume and flags branded searches', () => {
    const res = estimateSearchVolumeAdvanced({ keyword: 'liquid iv packets' });
    expect(res.isBranded).toBe(true);
    expect(res.brandedDemandType).toBe('BRANDED_NAVIGATIONAL_SEARCH');
    expect(res.evidenceExplanation).toContain('BRANDED NAVIGATIONAL SEARCH');
    expect(res.searchVolumeEstimate.brandToken).toBe('liquid iv');
  });

  it('6. Assert regulatory Path B gate purges keywords containing detected brands', () => {
    const gateRes = evaluatePathBRegulatoryGate('celestial seasonings tea');
    expect(gateRes.isPurged).toBe(true);
    expect(gateRes.purgeReason).toContain('celestial seasonings');
  });
});
