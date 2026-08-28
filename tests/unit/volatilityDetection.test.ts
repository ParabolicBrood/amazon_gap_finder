import { describe, it, expect } from 'vitest';
import { analyzeDemandTrend, classifyKeywordSeasonality, isEvergreenKeyword } from '../../src/services/volatilityDetection';

describe('Volatility & Trend Detection Engine', () => {
  describe('Keyword Seasonality Pattern Recognition', () => {
    it('should classify Q4 Holiday Seasonal keywords correctly', () => {
      const q4Keywords = [
        'christmas',
        'halloween',
        'gift for dad',
        'holiday ornament',
        'stocking stuffer',
        'advent calendar'
      ];

      q4Keywords.forEach((kw) => {
        const result = classifyKeywordSeasonality(kw);
        expect(result.isEvergreen).toBe(false);
        expect(result.evergreenStatus).toBe('Seasonal');
        expect(result.badgeText).toBe('Seasonal 🍂');
        expect(result.seasonalityType).toBe('Q4_HOLIDAY');
        expect(result.volatilityRisk).toBe('HIGH');
        expect(isEvergreenKeyword(kw)).toBe(false);
      });
    });

    it('should classify Summer / Weather Seasonal keywords correctly', () => {
      const summerKeywords = [
        'sunscreen',
        'beach towel',
        'cooling fan',
        'ice pop mold',
        'pool float'
      ];

      summerKeywords.forEach((kw) => {
        const result = classifyKeywordSeasonality(kw);
        expect(result.isEvergreen).toBe(false);
        expect(result.evergreenStatus).toBe('Seasonal');
        expect(result.badgeText).toBe('Seasonal 🍂');
        expect(result.seasonalityType).toBe('SUMMER');
        expect(result.volatilityRisk).toBe('HIGH');
        expect(isEvergreenKeyword(kw)).toBe(false);
      });
    });

    it('should classify New Year / Resolution Spike keywords correctly', () => {
      const newYearKeywords = [
        'planner 2026',
        'weight loss detox',
        'habit tracker'
      ];

      newYearKeywords.forEach((kw) => {
        const result = classifyKeywordSeasonality(kw);
        expect(result.isEvergreen).toBe(false);
        expect(result.evergreenStatus).toBe('Seasonal');
        expect(result.badgeText).toBe('Seasonal 🍂');
        expect(result.seasonalityType).toBe('NEW_YEAR');
        expect(result.volatilityRisk).toBe('HIGH');
        expect(isEvergreenKeyword(kw)).toBe(false);
      });
    });

    it('should classify Evergreen Core keywords correctly', () => {
      const evergreenKeywords = [
        'berberine',
        'apigenin',
        'dosing funnel',
        'puck screen',
        'organic turmeric powder'
      ];

      evergreenKeywords.forEach((kw) => {
        const result = classifyKeywordSeasonality(kw);
        expect(result.isEvergreen).toBe(true);
        expect(result.evergreenStatus).toBe('Evergreen');
        expect(result.badgeText).toBe('Evergreen 🌲');
        expect(result.seasonalityType).toBe('EVERGREEN');
        expect(result.volatilityRisk).toBe('LOW');
        expect(isEvergreenKeyword(kw)).toBe(true);
      });
    });
  });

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
