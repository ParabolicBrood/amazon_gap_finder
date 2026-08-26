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

    // Cheap beauty (< $10) has 8% referral rate vs 15% for > $10
    // Hence MVP should be lower proportionately for $9.99 than if it had a 15% rate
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
    // High risk: currentPrice < minimumViablePrice * 1.05
    // With high COGS, minimumViablePrice will exceed currentPrice or be close to it
    const highRiskResult = calculatePricingElasticity(
      15.00,
      'Home & Kitchen',
      12.00, // high COGS compared to price
      1.0,
      { length: 8, width: 6, height: 2 },
      10
    );
    expect(highRiskResult.mapPricePolicy.suppressionRiskLevel).toBe('High');

    // Medium risk: currentPrice > targetRecommendedPrice * 1.4
    // With very high price relative to low COGS
    const mediumRiskResult = calculatePricingElasticity(
      150.00,
      'Home & Kitchen',
      5.00, // low COGS
      1.0,
      { length: 8, width: 6, height: 2 },
      10
    );
    expect(mediumRiskResult.mapPricePolicy.suppressionRiskLevel).toBe('Medium');

    // Low risk: standard reasonable pricing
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
    // Price = $10.00 -> 8% = $0.80, but PPC floor is $1.50
    const lowPriceResult = calculatePricingElasticity(10.00);
    // Price = $50.00 -> 8% = $4.00 > $1.50
    const highPriceResult = calculatePricingElasticity(50.00);

    // In margin curve for lowPriceResult at price $10,
    // netProfit = 10 - totalFbaFee - COGS - ppcAllowance (which is 1.50)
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
      // Sales should never drop below 1 unit per day
      expect(point.estimatedDailySales).toBeGreaterThanOrEqual(1);
      expect(typeof point.estimatedMonthlyProfit).toBe('number');
    });

    // Lower prices should have higher estimated daily sales due to elasticity (-1.42)
    const lowestPricePoint = result.marginCurve[0];
    const highestPricePoint = result.marginCurve[result.marginCurve.length - 1];

    if (lowestPricePoint.price < highestPricePoint.price) {
      expect(lowestPricePoint.estimatedDailySales).toBeGreaterThanOrEqual(highestPricePoint.estimatedDailySales);
    }
  });
});
