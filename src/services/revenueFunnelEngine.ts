// src/services/revenueFunnelEngine.ts
// Transparent Multi-Stage Revenue & PPC Funnel Engine (v3.0.0-funnel)
// Models Searches -> Addressable Click Share -> CTR -> Conversion Rate -> Units -> Revenue -> Contribution Profit
// with P10/P50/P90 forecast ranges, organic vs paid channel separation, product age phases, and calibration hooks.

export interface FunnelAssumptions {
  productTitle: string;
  category: string;
  marketplace: string;
  currency: string;
  
  // Observed / Baseline Inputs
  monthlySearchVolume: number; // Observed from search volume estimator / SFR
  isSearchVolumeObserved: boolean;
  
  // Product Age & Lifecycle Phase
  productAgeMonths: number; // 0-3 = Launch, 3-6 = Stabilization, 6+ = Mature Ranking
  
  // Pricing & Unit Economics
  sellingPrice: number;
  landedCostPerUnit: number; // COGS + freight + placement
  amazonFeesPerUnit: number; // referral + FBA pick/pack + storage
  returnAndOtherCostPerUnit: number;
  
  // Organic Channel Assumptions
  organicClickSharePct: number; // e.g. 35% of total search clicks
  organicCtrPct: number; // e.g. 14.5%
  organicCvrPct: number; // e.g. 12.0%
  
  // Paid (PPC) Channel Assumptions
  paidClickSharePct: number; // e.g. 20% of total search clicks
  paidCtrPct: number; // e.g. 8.5%
  paidCvrPct: number; // e.g. 9.5%
  targetCpc: number; // e.g. $0.85
  
  // Calibration & Seasonality
  seasonalityMultiplier: number; // e.g. 1.15 for Q3/Q4 peak
  historicalCalibrationFactor: number; // 1.0 default, or adjusted via imported actuals
}

export interface FunnelStageOutput {
  clicks: number;
  units: number;
  revenue: number;
  adSpend: number;
  contributionProfit: number;
}

export interface ChannelFunnelResult {
  searchVolume: number;
  clickSharePct: number;
  ctrPct: number;
  clicks: number;
  cvrPct: number;
  units: number;
  revenue: number;
  adSpend: number;
  contributionProfit: number;
}

export interface FunnelForecastScenario {
  scenarioName: 'p10_bearish' | 'p50_baseline' | 'p90_bullish';
  label: string;
  lifecyclePhase: 'Launch (0-3m)' | 'Stabilization (3-6m)' | 'Mature Ranking (6m+)';
  organic: ChannelFunnelResult;
  paid: ChannelFunnelResult;
  totalUnits: number;
  totalRevenue: number;
  totalAdSpend: number;
  totalContributionProfit: number;
  netMarginPct: number;
  breakEvenCpc: number;
  breakEvenConversionRatePct: number;
  tacosPct: number; // Total Advertising Cost of Sale
  metadataTags: {
    searchVolumeSource: 'Observed (SERP Index)' | 'Estimated (Heuristic Fallback)';
    clickShareSource: 'Assumption (Editable Model)';
    ctrCvrSource: 'Assumption (Category Benchmark)';
  };
}

export interface RevenueFunnelAnalysis {
  scenarios: {
    p10_bearish: FunnelForecastScenario;
    p50_baseline: FunnelForecastScenario;
    p90_bullish: FunnelForecastScenario;
  };
  breakEvenCpc: number;
  breakEvenConversionRatePct: number;
  maxAllowableCpc: number;
  calibrationStatus: string;
  timestamp: number;
}

/**
  * Evaluates a single channel (Organic or Paid) given assumptions and multipliers
  */
function evaluateChannelFunnel(
  searches: number,
  clickSharePct: number,
  ctrPct: number,
  cvrPct: number,
  sellingPrice: number,
  contributionMarginPerUnit: number,
  cpc: number,
  isPaid: boolean
): ChannelFunnelResult {
  const clickShare = Math.max(0, Math.min(100, clickSharePct)) / 100;
  const ctr = Math.max(0.1, Math.min(100, ctrPct)) / 100;
  const cvr = Math.max(0.1, Math.min(100, cvrPct)) / 100;

  const clicks = Math.round(searches * clickShare * ctr);
  const units = Math.round(clicks * cvr);
  const revenue = Math.round(units * sellingPrice * 100) / 100;
  const adSpend = isPaid ? Math.round(clicks * cpc * 100) / 100 : 0;
  const grossProfitBeforeAd = units * contributionMarginPerUnit;
  const contributionProfit = Math.round((grossProfitBeforeAd - adSpend) * 100) / 100;

  return {
    searchVolume: searches,
    clickSharePct,
    ctrPct,
    clicks,
    cvrPct,
    units,
    revenue,
    adSpend,
    contributionProfit
  };
}

/**
  * Runs the complete multi-stage revenue and PPC funnel analysis with P10/P50/P90 ranges
  */
export function generateRevenueFunnelAnalysis(assumptions: FunnelAssumptions): RevenueFunnelAnalysis {
  // Normalize monetary inputs if cent values are passed
  const isCentPayload = assumptions.sellingPrice > 200 && assumptions.sellingPrice <= 4000 && (assumptions.sellingPrice % 100 !== 0);
  const normPrice = isCentPayload ? assumptions.sellingPrice / 100 : assumptions.sellingPrice;
  const normLandedCost = isCentPayload || (assumptions.landedCostPerUnit > 100 && assumptions.landedCostPerUnit % 100 !== 0) ? assumptions.landedCostPerUnit / 100 : assumptions.landedCostPerUnit;
  const normAmazonFees = isCentPayload || (assumptions.amazonFeesPerUnit > 100 && assumptions.amazonFeesPerUnit % 100 !== 0) ? assumptions.amazonFeesPerUnit / 100 : assumptions.amazonFeesPerUnit;
  const normReturnOtherCost = isCentPayload || (assumptions.returnAndOtherCostPerUnit > 100 && assumptions.returnAndOtherCostPerUnit % 100 !== 0) ? assumptions.returnAndOtherCostPerUnit / 100 : assumptions.returnAndOtherCostPerUnit;
  const normTargetCpc = assumptions.targetCpc > 20 && (assumptions.targetCpc % 100 !== 0) ? assumptions.targetCpc / 100 : assumptions.targetCpc;

  // Determine Lifecycle Phase Multipliers based on Product Age
  let launchMultiplier = 1.0;
  let phaseName: FunnelForecastScenario['lifecyclePhase'] = 'Mature Ranking (6m+)';

  if (assumptions.productAgeMonths <= 3) {
    launchMultiplier = 0.55; // Launch ramp-up: lower organic visibility, high PPC dependency
    phaseName = 'Launch (0-3m)';
  } else if (assumptions.productAgeMonths <= 6) {
    launchMultiplier = 0.82; // Stabilization phase
    phaseName = 'Stabilization (3-6m)';
  }

  const effectiveSearches = Math.round(
    assumptions.monthlySearchVolume * assumptions.seasonalityMultiplier * assumptions.historicalCalibrationFactor
  );

  const unitCostTotal = normLandedCost + normAmazonFees + normReturnOtherCost;
  const contributionMarginPerUnit = normPrice - unitCostTotal;

  // Break-even Calculations
  const rawBreakEvenCpc = contributionMarginPerUnit > 0
    ? contributionMarginPerUnit * (assumptions.organicCvrPct / 100)
    : 0;
  const breakEvenCpc = Math.round(Math.min(rawBreakEvenCpc, normPrice * 0.50, 15.00) * 100) / 100;
  
  const breakEvenConversionRatePct = (contributionMarginPerUnit > 0 && normTargetCpc > 0)
    ? Math.round(((normTargetCpc / contributionMarginPerUnit) * 100) * 10) / 10
    : 99.9;

  const maxAllowableCpc = Math.round(breakEvenCpc * 0.85 * 100) / 100;

  // Helper to build scenario
  const buildScenario = (
    name: 'p10_bearish' | 'p50_baseline' | 'p90_bullish',
    label: string,
    searchScale: number,
    orgShareScale: number,
    cvrScale: number,
    paidShareScale: number
  ): FunnelForecastScenario => {
    const scaledSearches = Math.round(effectiveSearches * searchScale);
    
    // Organic channel
    const orgShare = Math.min(60, assumptions.organicClickSharePct * orgShareScale * (name === 'p10_bearish' ? 0.75 : name === 'p90_bullish' ? 1.2 : launchMultiplier));
    const orgCtr = assumptions.organicCtrPct * (name === 'p10_bearish' ? 0.85 : name === 'p90_bullish' ? 1.1 : 1.0);
    const orgCvr = assumptions.organicCvrPct * cvrScale * (name === 'p10_bearish' ? 0.80 : name === 'p90_bullish' ? 1.15 : 1.0);

    const organic = evaluateChannelFunnel(
      scaledSearches,
      orgShare,
      orgCtr,
      orgCvr,
      normPrice,
      contributionMarginPerUnit,
      normTargetCpc,
      false
    );

    // Paid channel
    const paidShare = Math.min(40, assumptions.paidClickSharePct * paidShareScale * (name === 'p10_bearish' ? 1.2 : name === 'p90_bullish' ? 0.9 : (2 - launchMultiplier)));
    const paidCtr = assumptions.paidCtrPct * (name === 'p10_bearish' ? 0.9 : name === 'p90_bullish' ? 1.1 : 1.0);
    const paidCvr = assumptions.paidCvrPct * cvrScale * (name === 'p10_bearish' ? 0.85 : name === 'p90_bullish' ? 1.1 : 1.0);
    const effectiveCpc = normTargetCpc * (name === 'p10_bearish' ? 1.15 : name === 'p90_bullish' ? 0.90 : 1.0);

    const paid = evaluateChannelFunnel(
      scaledSearches,
      paidShare,
      paidCtr,
      paidCvr,
      normPrice,
      contributionMarginPerUnit,
      effectiveCpc,
      true
    );

    const totalUnits = organic.units + paid.units;
    const totalRevenue = Math.round((organic.revenue + paid.revenue) * 100) / 100;
    const totalAdSpend = paid.adSpend;
    const totalContributionProfit = Math.round((organic.contributionProfit + paid.contributionProfit) * 100) / 100;
    const netMarginPct = totalRevenue > 0 ? Math.round((totalContributionProfit / totalRevenue) * 1000) / 10 : 0;
    const tacosPct = totalRevenue > 0 ? Math.round((totalAdSpend / totalRevenue) * 1000) / 10 : 0;

    return {
      scenarioName: name,
      label,
      lifecyclePhase: phaseName,
      organic,
      paid,
      totalUnits,
      totalRevenue,
      totalAdSpend,
      totalContributionProfit,
      netMarginPct,
      breakEvenCpc,
      breakEvenConversionRatePct,
      tacosPct,
      metadataTags: {
        searchVolumeSource: assumptions.isSearchVolumeObserved ? 'Observed (SERP Index)' : 'Estimated (Heuristic Fallback)',
        clickShareSource: 'Assumption (Editable Model)',
        ctrCvrSource: 'Assumption (Category Benchmark)'
      }
    };
  };

  return {
    scenarios: {
      p10_bearish: buildScenario('p10_bearish', 'P10 Bearish (Slow Rank & High Ad Costs)', 0.75, 0.70, 0.85, 1.20),
      p50_baseline: buildScenario('p50_baseline', 'P50 Baseline (Expected Category Performance)', 1.00, 1.00, 1.00, 1.00),
      p90_bullish: buildScenario('p90_bullish', 'P90 Bullish (Top-3 Rank & High Conversion)', 1.25, 1.30, 1.18, 0.85)
    },
    breakEvenCpc,
    breakEvenConversionRatePct,
    maxAllowableCpc,
    calibrationStatus: assumptions.historicalCalibrationFactor !== 1.0 ? 'Calibrated with Seller Actuals' : 'Uncalibrated Model Baseline',
    timestamp: Date.now()
  };
}
