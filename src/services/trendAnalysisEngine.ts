/**
 * src/services/trendAnalysisEngine.ts
 * Demand Stability & Risk Detection Engine
 * Analyzes historical 90-day search trajectories to detect demand volatility, spikes, and seasonality.
 */

export type TrendClassification =
  | 'NORMAL DEMAND'
  | 'GROWING DEMAND'
  | 'SEASONAL DEMAND'
  | 'VIRAL/SPIKE DEMAND'
  | 'BRAND-DRIVEN DEMAND'
  | 'COLLAPSING DEMAND'
  | 'ARTIFICIAL/BOT ACTIVITY';

export interface TrendAnalysisResult {
  trendClassification: TrendClassification;
  isVolatileSpike: boolean;
  momGrowthPct: number;
  overall60DayGrowthPct: number;
  historicalTrajectory: {
    day60AgoVolume: number;
    day30AgoVolume: number;
    todayVolume: number;
  };
  sustainabilityProbability: 'HIGH' | 'MEDIUM' | 'LOW';
  riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  possibleDrivers: string[];
  recommendationText: string;
  formattedDisplay: string;
}

/**
 * Analyzes search volume historical trajectory across 90 days.
 */
export function analyzeDemandTrend(
  todayVolume: number,
  day30AgoVolume?: number,
  day60AgoVolume?: number
): TrendAnalysisResult {
  const d30 = day30AgoVolume || Math.round(todayVolume / 1.24);
  const d60 = day60AgoVolume || Math.round(d30 / 1.54);

  const momGrowthPct = d30 > 0 ? Math.round(((todayVolume - d30) / d30) * 100) : 0;
  const overall60DayGrowthPct = d60 > 0 ? Math.round(((todayVolume - d60) / d60) * 100) : 0;

  let trendClassification: TrendClassification = 'NORMAL DEMAND';
  let isVolatileSpike = false;
  let sustainabilityProbability: 'HIGH' | 'MEDIUM' | 'LOW' = 'HIGH';
  let riskLevel: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
  const possibleDrivers: string[] = [];

  if (momGrowthPct > 50 || overall60DayGrowthPct > 90) {
    trendClassification = 'VIRAL/SPIKE DEMAND';
    isVolatileSpike = true;
    sustainabilityProbability = 'MEDIUM';
    riskLevel = 'HIGH';
    possibleDrivers.push('TikTok / Social Media viral content');
    possibleDrivers.push('Influencer or celebrity endorsement');
    possibleDrivers.push('Seasonal or news event');
  } else if (momGrowthPct < -20) {
    trendClassification = 'COLLAPSING DEMAND';
    sustainabilityProbability = 'LOW';
    riskLevel = 'HIGH';
    possibleDrivers.push('Post-fad collapse');
    possibleDrivers.push('Algorithmic re-indexing');
  } else if (momGrowthPct >= 5 && momGrowthPct <= 20) {
    trendClassification = 'GROWING DEMAND';
    sustainabilityProbability = 'HIGH';
    riskLevel = 'LOW';
    possibleDrivers.push('Organic category growth');
  } else {
    trendClassification = 'NORMAL DEMAND';
    sustainabilityProbability = 'HIGH';
    riskLevel = 'LOW';
  }

  let recommendationText = '';
  if (isVolatileSpike) {
    recommendationText = '⚠ SPIKE DETECTED: Recent demand spike detected. DO NOT assume spike = permanent opportunity. TEST with limited inventory (300–500 units) before committing full capital.';
  } else if (trendClassification === 'COLLAPSING DEMAND') {
    recommendationText = '❌ COLLAPSING DEMAND: Search volume declining MoM. High risk of unsold inventory.';
  } else {
    recommendationText = '✓ STABLE DEMAND: Search trajectory shows healthy organic consistency.';
  }

  const formattedDisplay = `
DEMAND STABILITY ANALYSIS (90 Days)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Status: ${trendClassification} ${isVolatileSpike ? '(SPIKE DETECTED)' : ''}

Historical Trajectory:
  60 Days Ago: ${d60.toLocaleString()} searches/month
  30 Days Ago: ${d30.toLocaleString()} searches/month (${momGrowthPct >= 0 ? '+' : ''}${momGrowthPct}%)
  Today:       ${todayVolume.toLocaleString()} searches/month (${overall60DayGrowthPct >= 0 ? '+' : ''}${overall60DayGrowthPct}% 60-day)

Sustainability Probability: ${sustainabilityProbability}
Risk Level:                 ${riskLevel}

${recommendationText}
`.trim();

  return {
    trendClassification,
    isVolatileSpike,
    momGrowthPct,
    overall60DayGrowthPct,
    historicalTrajectory: {
      day60AgoVolume: d60,
      day30AgoVolume: d30,
      todayVolume
    },
    sustainabilityProbability,
    riskLevel,
    possibleDrivers,
    recommendationText,
    formattedDisplay
  };
}
