import { describe, it, expect } from 'vitest';
import { generateDynamicNicheDossier, isIngestibleDomainQuery } from '../../src/services/nicheOpportunityEngine';

describe('nicheOpportunityEngine tests', () => {
  it('correctly classifies ingestible queries', () => {
    expect(isIngestibleDomainQuery('apigenin powder')).toBe(true);
    expect(isIngestibleDomainQuery('berberine extract')).toBe(true);
    expect(isIngestibleDomainQuery('glutathione capsules')).toBe(true);
    expect(isIngestibleDomainQuery('puck screen')).toBe(false);
    expect(isIngestibleDomainQuery('dosing funnel')).toBe(false);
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

  it('generates a hardware dossier for coffee hardware queries with mechanical upgrades', () => {
    const dossier = generateDynamicNicheDossier('puck screen', 'Home & Kitchen');

    expect(dossier.category).toBe('Home & Kitchen');
    expect(dossier.title).toContain('Puck screen');

    const fullContent = JSON.stringify(dossier).toLowerCase();
    expect(fullContent).toMatch(/cnc|aluminum|magnetic|silicone/);
  });
});
