/**
 * src/services/volatilityDetection.ts
 * Year-over-Year Demand Volatility, Holiday Seasonality & Evergreen Classification Engine
 * Classifies discovered keywords as Evergreen 🌲 or Seasonal / Trend-Spike 🍂
 */

export { analyzeDemandTrend } from './trendAnalysisEngine';
export type { TrendClassification, TrendAnalysisResult } from './trendAnalysisEngine';

export type SeasonalityType = 'Q4_HOLIDAY' | 'SUMMER' | 'NEW_YEAR' | 'EVERGREEN';

export interface KeywordSeasonalityClassification {
  isEvergreen: boolean;
  evergreenStatus: 'Evergreen' | 'Seasonal';
  badgeText: 'Evergreen 🌲' | 'Seasonal 🍂';
  seasonalityType: SeasonalityType;
  volatilityRisk: 'LOW' | 'HIGH';
  reason: string;
}

// Q4 Holiday Seasonal Indicators
const Q4_HOLIDAY_KEYWORDS = [
  'christmas',
  'halloween',
  'gift for dad',
  'holiday ornament',
  'stocking stuffer',
  'advent calendar',
  'valentine',
  'easter',
  'winter',
  'fall',
  'black friday',
  'prime day',
  'holiday',
  'thanksgiving'
];

// Summer / Weather Seasonal Indicators
const SUMMER_WEATHER_KEYWORDS = [
  'sunscreen',
  'beach towel',
  'cooling fan',
  'ice pop mold',
  'pool float',
  'summer'
];

// New Year / Resolution Spike Indicators
const NEW_YEAR_RESOLUTION_KEYWORDS = [
  'planner 2026',
  'planner 2025',
  'weight loss detox',
  'habit tracker',
  'new year resolution'
];

// Evergreen Core Tokens / Patterns (Ingestible powders, barista tools, kitchen basics)
const EVERGREEN_CORE_KEYWORDS = [
  'berberine',
  'apigenin',
  'ergothioneine',
  'spermidine',
  'dosing funnel',
  'puck screen',
  'tamper',
  'portafilter',
  'kitchen'
];

/**
 * Classifies a keyword's seasonality profile and volatility risk.
 */
export function classifyKeywordSeasonality(keyword: string): KeywordSeasonalityClassification {
  const clean = keyword.toLowerCase().trim();

  // 1. Check Q4 Holiday Seasonal
  for (const q4Term of Q4_HOLIDAY_KEYWORDS) {
    if (clean.includes(q4Term)) {
      return {
        isEvergreen: false,
        evergreenStatus: 'Seasonal',
        badgeText: 'Seasonal 🍂',
        seasonalityType: 'Q4_HOLIDAY',
        volatilityRisk: 'HIGH',
        reason: `Q4 Holiday seasonality pattern matched ("${q4Term}")`
      };
    }
  }

  // 2. Check Summer / Weather Seasonal
  for (const summerTerm of SUMMER_WEATHER_KEYWORDS) {
    if (clean.includes(summerTerm)) {
      return {
        isEvergreen: false,
        evergreenStatus: 'Seasonal',
        badgeText: 'Seasonal 🍂',
        seasonalityType: 'SUMMER',
        volatilityRisk: 'HIGH',
        reason: `Summer / Weather seasonality pattern matched ("${summerTerm}")`
      };
    }
  }

  // 3. Check New Year / Resolution Spike
  for (const nyTerm of NEW_YEAR_RESOLUTION_KEYWORDS) {
    if (clean.includes(nyTerm)) {
      return {
        isEvergreen: false,
        evergreenStatus: 'Seasonal',
        badgeText: 'Seasonal 🍂',
        seasonalityType: 'NEW_YEAR',
        volatilityRisk: 'HIGH',
        reason: `New Year / Resolution spike pattern matched ("${nyTerm}")`
      };
    }
  }

  // Default to Evergreen Core (Low Volatility)
  let reason = 'Stable year-round demand trajectory';
  for (const coreTerm of EVERGREEN_CORE_KEYWORDS) {
    if (clean.includes(coreTerm)) {
      reason = `Evergreen core demand anchor matched ("${coreTerm}")`;
      break;
    }
  }

  return {
    isEvergreen: true,
    evergreenStatus: 'Evergreen',
    badgeText: 'Evergreen 🌲',
    seasonalityType: 'EVERGREEN',
    volatilityRisk: 'LOW',
    reason
  };
}

/**
 * Fast boolean helper to check whether a keyword is evergreen.
 */
export function isEvergreenKeyword(keyword: string): boolean {
  return classifyKeywordSeasonality(keyword).isEvergreen;
}
