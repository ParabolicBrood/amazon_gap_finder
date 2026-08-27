import { describe, it, expect } from 'vitest';
import { reverseEngineerDemandFromSales, detectSubstituteSpillover } from '../../src/services/blueOceanMethodEngine';

describe('Demand Reverse-Engineering & Substitute Spillover', () => {
  it('should convert 650 direct monthly sales velocity into realistic search volume range', () => {
    const result = reverseEngineerDemandFromSales(650, 86000, 1800);
    expect(result.estimatedSearchVolumeLow).toBeGreaterThan(4500);
    expect(result.estimatedSearchVolumeHigh).toBeLessThan(10000);
    expect(result.verificationSources.liveSerpSales).toBe(650);
  });

  it('should detect substitute spillover when substitute volume >= 5,000 and direct sellers <= 5', () => {
    const spillover = detectSubstituteSpillover(5, 650, 23, 25000);
    expect(spillover.isSpilloverDetected).toBe(true);
    expect(spillover.alertTitle).toBe('SUBSTITUTE SPILLOVER ALERT');
    expect(spillover.alertText).toContain('Amazon is injecting 23 substitute products');
  });

  it('should NOT flag substitute spillover when direct competitors meet demand', () => {
    const balanced = detectSubstituteSpillover(12, 4500, 2, 800);
    expect(balanced.isSpilloverDetected).toBe(false);
  });
});
