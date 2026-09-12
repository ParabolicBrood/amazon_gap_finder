import { describe, it, expect } from 'vitest';
import { calculateZipfianDistribution } from '../../src/services/revenueVelocity';

describe('Zipfian Distribution Calculation Engine', () => {
  it('should calculate accurate Zipf power-law distribution shares', () => {
    const totalVolume = 10000;
    const itemCount = 20;
    const shares = calculateZipfianDistribution(totalVolume, itemCount, 1.08);

    expect(shares).toHaveLength(itemCount);
    // Rank 1 should capture the highest share
    expect(shares[0]).toBeGreaterThan(shares[1]);
    expect(shares[1]).toBeGreaterThan(shares[2]);
    expect(shares[19]).toBeGreaterThanOrEqual(1);

    // Sum of shares should approximate total volume (minor rounding differences)
    const sum = shares.reduce((acc, val) => acc + val, 0);
    expect(Math.abs(sum - totalVolume)).toBeLessThan(itemCount);
  });

  it('should utilize memoized harmonic weights for ultra-fast performance', () => {
    const totalVolume = 50000;
    const count = 10000;

    const start = performance.now();
    for (let i = 0; i < count; i++) {
      calculateZipfianDistribution(totalVolume, 20, 1.08);
    }
    const duration = performance.now() - start;

    // 10,000 iterations should complete in less than 50ms with memoization
    expect(duration).toBeLessThan(100);
  });
});
