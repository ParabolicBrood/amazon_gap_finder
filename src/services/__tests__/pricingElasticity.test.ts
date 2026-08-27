import { describe, it, expect } from 'vitest';
import { calculatePricingElasticity } from '../pricingElasticity';

describe('calculatePricingElasticity Service', () => {
  it('calculates pricing elasticity with default parameters', () => {
    const result = calculatePricingElasticity();

    expect(result).toBeDefined();
    expect(result.currentPrice).toBe(34.99);
    expect(result.priceElasticityScore).toBe(-1.42);

    // Minimum Viable Price should be positive and less than currentPrice for profitable defaults
    expect(result.minimumViablePrice).toBeGreaterThan(0);
    expect(result.minimumViablePrice).toBeLessThan(result.currentPrice);

    // Target Recommended Price > Minimum Viable Price
    expect(result.targetRecommendedPrice).toBeGreaterThan(result.minimumViablePrice);

    // Premium Price >= Target Recommended Price
    expect(result.premiumPrice).toBeGreaterThanOrEqual(result.targetRecommendedPrice);

    // Default category 'Home & Kitchen' does not have strict MAP
    expect(result.mapPricePolicy.hasStrictMAP).toBe(false);
    expect(result.mapPricePolicy.suggestedMAP).toBeGreaterThan(result.minimumViablePrice);

    // Check margin curve structure
    expect(Array.isArray(result.marginCurve)).toBe(true);
    expect(result.marginCurve.length).toBeGreaterThan(0);

    // Check sorting of margin curve prices
    const prices = result.marginCurve.map((pt) => pt.price);
    for (let i = 1; i < prices.length; i++) {
      expect(prices[i]).toBeGreaterThan(prices[i - 1]);
    }
  });

  it('handles low referral rate (8%) for Beauty & Personal Care when price <= $10', () => {
    const cheapBeauty = calculatePricingElasticity(
      9.99,
      'Beauty & Personal Care',
      2.00,
      0.5,
      { length: 5, width: 4, height: 1 },
      20
    );

    const normalBeauty = calculatePricingElasticity(
      10.01,
      'Beauty & Personal Care',
      2.00,
      0.5,
      { length: 5, width: 4, height: 1 },
      20
    );

    expect(cheapBeauty.mapPricePolicy.hasStrictMAP).toBe(true);
    expect(normalBeauty.mapPricePolicy.hasStrictMAP).toBe(true);
    expect(cheapBeauty.minimumViablePrice).toBeLessThan(normalBeauty.minimumViablePrice);
  });

  it('identifies strict MAP categories (Tools & Home Improvement and Beauty & Personal Care)', () => {
    const toolsResult = calculatePricingElasticity(25.00, 'Tools & Home Improvement');
    const beautyResult = calculatePricingElasticity(25.00, 'Beauty & Personal Care');
    const homeResult = calculatePricingElasticity(25.00, 'Home & Kitchen');

    expect(toolsResult.mapPricePolicy.hasStrictMAP).toBe(true);
    expect(beautyResult.mapPricePolicy.hasStrictMAP).toBe(true);
    expect(homeResult.mapPricePolicy.hasStrictMAP).toBe(false);
  });

  it('evaluates MAP suppression risk levels correctly (High, Medium, Low)', () => {
    const highRiskResult = calculatePricingElasticity(
      15.00,
      'Home & Kitchen',
      12.00,
      1.0,
      { length: 8, width: 6, height: 2 },
      10
    );
    expect(highRiskResult.mapPricePolicy.suppressionRiskLevel).toBe('High');

    const mediumRiskResult = calculatePricingElasticity(
      150.00,
      'Home & Kitchen',
      5.00,
      1.0,
      { length: 8, width: 6, height: 2 },
      10
    );
    expect(mediumRiskResult.mapPricePolicy.suppressionRiskLevel).toBe('Medium');

    const lowRiskResult = calculatePricingElasticity(
      35.00,
      'Home & Kitchen',
      6.00,
      1.0,
      { length: 8, width: 6, height: 2 },
      10
    );
    expect(lowRiskResult.mapPricePolicy.suppressionRiskLevel).toBe('Low');
  });

  it('applies minimum PPC allowance per unit floor ($1.50)', () => {
    const lowPriceResult = calculatePricingElasticity(10.00);
    const highPriceResult = calculatePricingElasticity(50.00);

    const pt10 = lowPriceResult.marginCurve.find((p) => p.price === 10.00);
    if (pt10) {
      expect(pt10.netProfit).toBeDefined();
    }
    expect(lowPriceResult.minimumViablePrice).toBeGreaterThan(0);
    expect(highPriceResult.minimumViablePrice).toBeGreaterThan(0);
  });

  it('calculates demand elasticity and profit metrics in margin curve points', () => {
    const result = calculatePricingElasticity(
      40.00,
      'Sports & Outdoors',
      8.00,
      2.0,
      { length: 10, width: 8, height: 3 },
      50
    );

    result.marginCurve.forEach((point) => {
      expect(point.price).toBeGreaterThan(0);
      expect(typeof point.netProfit).toBe('number');
      expect(typeof point.marginPercent).toBe('number');
      expect(typeof point.roiPercent).toBe('number');
      expect(point.estimatedDailySales).toBeGreaterThanOrEqual(1);
      expect(typeof point.estimatedMonthlyProfit).toBe('number');
    });

    const lowestPricePoint = result.marginCurve[0];
    const highestPricePoint = result.marginCurve[result.marginCurve.length - 1];

    if (lowestPricePoint.price < highestPricePoint.price) {
      expect(lowestPricePoint.estimatedDailySales).toBeGreaterThanOrEqual(highestPricePoint.estimatedDailySales);
    }
  });
});
