import { describe, it, expect } from 'vitest';
import { generateDynamicNicheDossier, isIngestibleDomainQuery } from '../../src/services/nicheOpportunityEngine';
import { generateReviewTeardownAnalysis, classifyProductDomain } from '../../src/services/reviewDefectMiningEngine';

describe('nicheOpportunityEngine tests', () => {
  it('correctly classifies ingestible queries', () => {
    expect(isIngestibleDomainQuery('apigenin powder')).toBe(true);
    expect(isIngestibleDomainQuery('berberine extract')).toBe(true);
    expect(isIngestibleDomainQuery('glutathione capsules')).toBe(true);
    expect(isIngestibleDomainQuery('gluta tea')).toBe(true);
    expect(isIngestibleDomainQuery('berberine powder')).toBe(true);
    expect(isIngestibleDomainQuery('hibiscus tea')).toBe(true);
    expect(isIngestibleDomainQuery('puck screen')).toBe(false);
    expect(isIngestibleDomainQuery('dosing funnel')).toBe(false);
  });

  it('guarantees searching "gluta tea", "berberine powder", or "hibiscus tea" NEVER returns hardware terms', () => {
    const targetQueries = ['gluta tea', 'berberine powder', 'hibiscus tea'];
    const prohibitedHardwareTerms = [
      '6061', 'cnc', 'wrench', 'eva hard-shell', 'solid-cast', 'weld points', 'setup wrench', 'latches', 'quick-release grip', 'anti-fatigue'
    ];

    for (const q of targetQueries) {
      // 1. Check Dossier
      const dossier = generateDynamicNicheDossier(q);
      const dossierContent = JSON.stringify(dossier).toLowerCase();

      expect(isIngestibleDomainQuery(q)).toBe(true);
      expect(dossier.category).toMatch(/Grocery & Gourmet Food|Health & Household/);

      for (const term of prohibitedHardwareTerms) {
        expect(dossierContent).not.toContain(term);
      }

      // 2. Check Review Teardown
      expect(classifyProductDomain(q)).toBe('INGESTIBLE_FOOD_POWDER');
      const teardown = generateReviewTeardownAnalysis(q);
      const teardownContent = JSON.stringify(teardown).toLowerCase();

      for (const term of prohibitedHardwareTerms) {
        expect(teardownContent).not.toContain(term);
      }
    }
  });

  it('generates a dietary supplement/grocery dossier for apigenin powder with 0 hardware terms', () => {
    const dossier = generateDynamicNicheDossier('apigenin powder');

    expect(dossier.category).toMatch(/Grocery & Gourmet Food|Health & Household/);
    expect(dossier.title.toLowerCase()).toContain('apigenin powder');
    expect(dossier.title).toMatch(/Single-Serve Stick Packs|Pure Freeze-Dried Micro-Dose Pouch|Nitrogen-Flushed Sachet/);

    const fullContent = JSON.stringify(dossier).toLowerCase();

    // Verify 0 hardware terms present
    const hardwareTerms = ['latch', 'latches', 'quick-release grip', 'cnc aluminum', 'eva case', 'mechanical'];
    hardwareTerms.forEach(term => {
      expect(fullContent).not.toContain(term);
    });

    // Verify presence of ingestible defect and manufacturing upgrade terms
    expect(fullContent).toMatch(/solubility|clumping|stick pack|sachet|micronization|monk-fruit/);
  });

  it('generates a hardware dossier for coffee hardware queries with structural steel upgrades', () => {
    const dossier = generateDynamicNicheDossier('puck screen', 'Home & Kitchen');

    expect(dossier.category).toBe('Home & Kitchen');
    expect(dossier.title).toContain('Puck screen');

    const fullContent = JSON.stringify(dossier).toLowerCase();
    expect(fullContent).toMatch(/steel|fasteners|hex key/);
  });

  it('generates a beauty dossier for skincare queries with airless pump and non-comedogenic solutions', () => {
    const dossier = generateDynamicNicheDossier('retinol serum', 'Beauty & Personal Care');

    expect(dossier.category).toBe('Beauty & Personal Care');
    expect(dossier.title).toContain('Retinol serum');

    const fullContent = JSON.stringify(dossier).toLowerCase();
    expect(fullContent).toMatch(/airless|vacuum pump|non-comedogenic|greasy/);

    // Verify 0 hardware terms
    const hardwareTerms = ['6061', 'cnc', 'hex key', 'gusset-welded', 'structural steel'];
    hardwareTerms.forEach(term => {
      expect(fullContent).not.toContain(term);
    });
  });
});
