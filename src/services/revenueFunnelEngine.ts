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
 * Sanitizes and enforces safety bounds on input assumptions to prevent NaN or divide-by-zero errors.
 */
function sanitizeAssumptions(raw: FunnelAssumptions): FunnelAssumptions {
  const safeNumber = (val: any, fallback: number = 0, min: number = 0, max: number = Infinity): number => {
    const num = Number(val);
    if (isNaN(num) || !isFinite(num)) return fallback;
    return Math.max(min, Math.min(max, num));
  };

  return {
    productTitle: String(raw.productTitle || 'Untitled Product'),
    category: String(raw.category || 'General'),
    marketplace: String(raw.marketplace || 'US'),
    currency: String(raw.currency || 'USD'),
    monthlySearchVolume: safeNumber(raw.monthlySearchVolume, 0, 0),
    isSearchVolumeObserved: Boolean(raw.isSearchVolumeObserved),
    productAgeMonths: safeNumber(raw.productAgeMonths, 12, 0, 600),
    sellingPrice: safeNumber(raw.sellingPrice, 0, 0),
    landedCostPerUnit: safeNumber(raw.landedCostPerUnit, 0, 0),
    amazonFeesPerUnit: safeNumber(raw.amazonFeesPerUnit, 0, 0),
    returnAndOtherCostPerUnit: safeNumber(raw.returnAndOtherCostPerUnit, 0, 0),
    organicClickSharePct: safeNumber(raw.organicClickSharePct, 0, 0, 100),
    organicCtrPct: safeNumber(raw.organicCtrPct, 0, 0, 100),
    organicCvrPct: safeNumber(raw.organicCvrPct, 0, 0, 100),
    paidClickSharePct: safeNumber(raw.paidClickSharePct, 0, 0, 100),
    paidCtrPct: safeNumber(raw.paidCtrPct, 0, 0, 100),
    paidCvrPct: safeNumber(raw.paidCvrPct, 0, 0, 100),
    targetCpc: safeNumber(raw.targetCpc, 0, 0),
    seasonalityMultiplier: safeNumber(raw.seasonalityMultiplier, 1.0, 0.01, 10.0),
    historicalCalibrationFactor: safeNumber(raw.historicalCalibrationFactor, 1.0, 0.01, 10.0)
  };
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
  const safeSearches = Math.max(0, isNaN(searches) || !isFinite(searches) ? 0 : searches);
  const clickShare = Math.max(0, Math.min(100, isNaN(clickSharePct) ? 0 : clickSharePct)) / 100;
  const ctr = Math.max(0, Math.min(100, isNaN(ctrPct) ? 0 : ctrPct)) / 100;
  const cvr = Math.max(0, Math.min(100, isNaN(cvrPct) ? 0 : cvrPct)) / 100;
  const safePrice = Math.max(0, isNaN(sellingPrice) ? 0 : sellingPrice);
  const safeCpc = Math.max(0, isNaN(cpc) ? 0 : cpc);

  const clicks = Math.round(safeSearches * clickShare * ctr);
  const units = Math.round(clicks * cvr);
  const revenue = Math.round(units * safePrice * 100) / 100;
  const adSpend = isPaid ? Math.round(clicks * safeCpc * 100) / 100 : 0;
  const grossProfitBeforeAd = units * (isNaN(contributionMarginPerUnit) ? 0 : contributionMarginPerUnit);
  const contributionProfit = Math.round((grossProfitBeforeAd - adSpend) * 100) / 100;

  return {
    searchVolume: safeSearches,
    clickSharePct: Math.round(clickShare * 1000) / 10,
    ctrPct: Math.round(ctr * 1000) / 10,
    clicks,
    cvrPct: Math.round(cvr * 1000) / 10,
    units,
    revenue,
    adSpend,
    contributionProfit
  };
}

/**
 * Runs the complete multi-stage revenue and PPC funnel analysis with P10/P50/P90 ranges
 */
export function generateRevenueFunnelAnalysis(rawAssumptions: FunnelAssumptions): RevenueFunnelAnalysis {
  const assumptions = sanitizeAssumptions(rawAssumptions);

  // Determine Lifecycle Phase Multipliers based on Product Age
  let launchMultiplier = 1.0;
  let paidLaunchFactor = 1.0;
  let phaseName: FunnelForecastScenario['lifecyclePhase'] = 'Mature Ranking (6m+)';

  if (assumptions.productAgeMonths <= 3) {
    launchMultiplier = 0.55; // Launch ramp-up: lower organic visibility
    paidLaunchFactor = 1.45;  // High PPC dependency during launch phase
    phaseName = 'Launch (0-3m)';
  } else if (assumptions.productAgeMonths <= 6) {
    launchMultiplier = 0.82; // Stabilization phase
    paidLaunchFactor = 1.18;  // Moderate PPC reliance
    phaseName = 'Stabilization (3-6m)';
  }

  const effectiveSearches = Math.round(
    assumptions.monthlySearchVolume * assumptions.seasonalityMultiplier * assumptions.historicalCalibrationFactor
  );

  const unitCostTotal = assumptions.landedCostPerUnit + assumptions.amazonFeesPerUnit + assumptions.returnAndOtherCostPerUnit;
  const contributionMarginPerUnit = assumptions.sellingPrice - unitCostTotal;

  // Break-even Calculations (using paid CVR or organic CVR fallback)
  const effectivePaidCvr = assumptions.paidCvrPct > 0 ? assumptions.paidCvrPct : assumptions.organicCvrPct;
  const breakEvenCpc = contributionMarginPerUnit > 0 
    ? Math.round(contributionMarginPerUnit * (effectivePaidCvr / 100) * 100) / 100
    : 0;
  
  const breakEvenConversionRatePct = (contributionMarginPerUnit > 0 && assumptions.targetCpc > 0)
    ? Math.min(99.9, Math.max(0.1, Math.round(((assumptions.targetCpc / contributionMarginPerUnit) * 100) * 10) / 10))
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
    
    // Organic channel: scaled by organic share scale, lifecycle multiplier, and scenario variance
    const orgShare = Math.min(60, assumptions.organicClickSharePct * orgShareScale * launchMultiplier);
    const orgCtr = assumptions.organicCtrPct * (name === 'p10_bearish' ? 0.85 : name === 'p90_bullish' ? 1.1 : 1.0);
    const orgCvr = assumptions.organicCvrPct * cvrScale * (name === 'p10_bearish' ? 0.80 : name === 'p90_bullish' ? 1.15 : 1.0);

    const organic = evaluateChannelFunnel(
      scaledSearches,
      orgShare,
      orgCtr,
      orgCvr,
      assumptions.sellingPrice,
      contributionMarginPerUnit,
      assumptions.targetCpc,
      false
    );

    // Paid channel: scaled by paid share scale, paid launch factor, and scenario variance
    const paidShare = Math.min(40, assumptions.paidClickSharePct * paidShareScale * paidLaunchFactor);
    const paidCtr = assumptions.paidCtrPct * (name === 'p10_bearish' ? 0.9 : name === 'p90_bullish' ? 1.1 : 1.0);
    const paidCvr = assumptions.paidCvrPct * cvrScale * (name === 'p10_bearish' ? 0.85 : name === 'p90_bullish' ? 1.1 : 1.0);
    const effectiveCpc = assumptions.targetCpc * (name === 'p10_bearish' ? 1.15 : name === 'p90_bullish' ? 0.90 : 1.0);

    const paid = evaluateChannelFunnel(
      scaledSearches,
      paidShare,
      paidCtr,
      paidCvr,
      assumptions.sellingPrice,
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

    const scenarioBreakEvenCpc = contributionMarginPerUnit > 0
      ? Math.round(contributionMarginPerUnit * (paid.cvrPct / 100) * 100) / 100
      : 0;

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
      breakEvenCpc: scenarioBreakEvenCpc,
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
