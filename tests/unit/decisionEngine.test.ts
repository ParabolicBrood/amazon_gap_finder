import { describe, it, expect } from 'vitest';
import { evaluateFbaDecision } from '../../src/services/decisionEngine';

describe('Capital Protection & Decision Engine', () => {
  it('should output TEST for volatile demand spike or entrenched incumbent', () => {
    const input = {
      keyword: 'berberine powder',
      monthlySearches: 2300,
      netMarginPct: 36.6,
      cogsFOB: 8.00,
      sellingPrice: 34.00,
      availableCapital: 10000,
      isSpikeVolatile: true,
      hasDominantIncumbent: true,
      hasUnmetDemand: true
    };

    const result = evaluateFbaDecision(input);
    expect(result.decision).toBe('TEST');
    expect(result.whyNotGo).toBeDefined();
    expect(result.whyNotPass).toBeDefined();
    expect(result.whatWouldChangeDecision.toUpgradeToGo.length).toBeGreaterThan(0);
  });

  it('should output GO for low-risk, stable demand with healthy margins', () => {
    const input = {
      keyword: 'organic turmeric kit',
      monthlySearches: 4500,
      netMarginPct: 32.0,
      cogsFOB: 6.00,
      sellingPrice: 29.99,
      availableCapital: 15000,
      isSpikeVolatile: false,
      hasDominantIncumbent: false,
      hasUnmetDemand: true
    };

    const result = evaluateFbaDecision(input);
    expect(result.decision).toBe('GO');
    expect(result.reasoning).toContain('All must-pass gates passed');
  });

  it('should output PASS when net margin is below 20% or capital is insufficient', () => {
    const input = {
      keyword: 'cheap phone case',
      monthlySearches: 8000,
      netMarginPct: 12.0, // Failed margin gate
      cogsFOB: 3.00,
      sellingPrice: 12.00,
      availableCapital: 2000
    };

    const result = evaluateFbaDecision(input);
    expect(result.decision).toBe('PASS');
    expect(result.reasoning).toContain('Failed one or more mandatory must-pass gates');
  });
});
