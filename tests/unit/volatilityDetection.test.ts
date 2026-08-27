import { describe, it, expect } from 'vitest';
import { analyzeDemandTrend } from '../../src/services/trendAnalysisEngine';

describe('Volatility & Trend Detection Engine', () => {
  it('should detect 92% 60-day growth as SPIKE DETECTED and flag high risk', () => {
    // 60 days ago: 1200, 30 days ago: 1850, Today: 2300 (+91.6% growth over 60 days)
    const result = analyzeDemandTrend(2300, 1850, 1200);
    expect(result.isVolatileSpike).toBe(true);
    expect(result.trendClassification).toBe('VIRAL/SPIKE DEMAND');
    expect(result.riskLevel).toBe('HIGH');
    expect(result.recommendationText).toContain('TEST with limited inventory');
  });

  it('should classify normal 5-10% MoM growth as GROWING DEMAND with low risk', () => {
    const result = analyzeDemandTrend(1200, 1100, 1000);
    expect(result.isVolatileSpike).toBe(false);
    expect(result.trendClassification).toBe('GROWING DEMAND');
    expect(result.riskLevel).toBe('LOW');
  });

  it('should classify >20% sustained decline as COLLAPSING DEMAND', () => {
    const result = analyzeDemandTrend(1000, 1500, 2000);
    expect(result.trendClassification).toBe('COLLAPSING DEMAND');
    expect(result.riskLevel).toBe('HIGH');
    expect(result.recommendationText).toContain('COLLAPSING DEMAND');
  });
});
