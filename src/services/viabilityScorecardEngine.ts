// src/services/viabilityScorecardEngine.ts
// Explainable, Configurable 7-Dimension Viability Scorecard Engine (v3.0.0)
// Implements separate dimensions, source/confidence breakdown, point tracking,
// uncertainty penalties, missing evidence warnings, and weighting profiles.

export const SCORECARD_MODEL_VERSION = "v3.0.0-scorecard";

export type ScoringProfileName = 'conservative-private-label' | 'high-margin-niche' | 'fast-validation' | 'default';

export interface ScorecardDimensionScore {
  dimensionKey: string;
  dimensionLabel: string;
  rawScore: number; // 0 - 100
  weight: number;   // normalized weight (0 - 1)
  weightedScore: number; // rawScore * weight
  maxPoints: number;
  pointsAwarded: number;
  source: string;
  confidence: 'High' | 'Medium' | 'Low' | 'Incomplete';
  explanation: string;
}

export interface ScorecardEvidenceInput {
  name: string;
  value: string | number | boolean;
  source: string;
  confidence: 'High' | 'Medium' | 'Low' | 'Incomplete';
  pointsDelta: number;
  note: string;
}

export interface ScorecardExplanationItem {
  dimensionKey: string;
  dimensionLabel: string;
  inputs: ScorecardEvidenceInput[];
  warnings: string[];
}

export interface ViabilityScorecardResult {
  overallScore: number; // 0 - 100
  opportunityTier: 'Prime Gap' | 'Strong Opportunity' | 'Moderate Opportunity' | 'Low / Saturated' | 'Incomplete Data';
  statusBadge: string;
  isComplete: boolean;
  isConfidenceCapped: boolean;
  modelVersion: string;
  profileName: ScoringProfileName;
  dimensions: {
    demandConfidence: ScorecardDimensionScore;
    marketAccessibility: ScorecardDimensionScore;
    relevancyGap: ScorecardDimensionScore;
    reviewDefectOpportunity: ScorecardDimensionScore;
    financialViability: ScorecardDimensionScore;
    trendSeasonalityRisk: ScorecardDimensionScore;
    operationalComplianceRisk: ScorecardDimensionScore;
  };
  explanations: ScorecardExplanationItem[];
  missingEvidenceWarnings: string[];
  recordedAssumptions: {
    searchVolume?: number;
    avgPrice?: number;
    notInTitlePercent?: number;
    top3ReviewMoat?: number;
    reviewDefectCount?: number;
    isEvergreen?: boolean;
    isGatedCategory?: boolean;
    dataConfidenceTier: string;
  };
}

export interface WeightingProfile {
  name: ScoringProfileName;
  label: string;
  weights: {
    demandConfidence: number;
    marketAccessibility: number;
    relevancyGap: number;
    reviewDefectOpportunity: number;
    financialViability: number;
    trendSeasonalityRisk: number;
    operationalComplianceRisk: number;
  };
}

export const WEIGHTING_PROFILES: Record<ScoringProfileName, WeightingProfile> = {
  'default': {
    name: 'default',
    label: 'Balanced Growth Profile',
    weights: {
      demandConfidence: 0.20,
      marketAccessibility: 0.15,
      relevancyGap: 0.20,
      reviewDefectOpportunity: 0.15,
      financialViability: 0.15,
      trendSeasonalityRisk: 0.10,
      operationalComplianceRisk: 0.05
    }
  },
  'conservative-private-label': {
    name: 'conservative-private-label',
    label: 'Conservative Private Label (Risk-Averse)',
    weights: {
      demandConfidence: 0.25,
      marketAccessibility: 0.10,
      relevancyGap: 0.15,
      reviewDefectOpportunity: 0.10,
      financialViability: 0.20,
      trendSeasonalityRisk: 0.10,
      operationalComplianceRisk: 0.10
    }
  },
  'high-margin-niche': {
    name: 'high-margin-niche',
    label: 'High-Margin Niche (Price & Margin Focused)',
    weights: {
      demandConfidence: 0.15,
      marketAccessibility: 0.10,
      relevancyGap: 0.20,
      reviewDefectOpportunity: 0.15,
      financialViability: 0.30,
      trendSeasonalityRisk: 0.05,
      operationalComplianceRisk: 0.05
    }
  },
  'fast-validation': {
    name: 'fast-validation',
    label: 'Fast-Validation Test (Low Barrier & High Gap)',
    weights: {
      demandConfidence: 0.15,
      marketAccessibility: 0.25,
      relevancyGap: 0.25,
      reviewDefectOpportunity: 0.20,
      financialViability: 0.10,
      trendSeasonalityRisk: 0.03,
      operationalComplianceRisk: 0.02
    }
  }
};

export interface BrandShareInput {
  brand: string;
  salesVolume?: number;
  revenue?: number;
}

export type HHIClassification = 'Highly Fragmented' | 'Moderately Concentrated' | 'Dominated / High Risk';

export interface HHIResult {
  hhi: number;
  classification: HHIClassification;
  description: string;
  isHighRisk: boolean;
  brandShares: Array<{
    brand: string;
    sharePercent: number;
    contributionToHHI: number;
  }>;
}

export interface SellerListingInput {
  fulfillment?: 'FBA' | 'FBM' | 'Amazon' | '1P' | string;
  isAmazon1P?: boolean;
  salesVolume?: number;
  revenue?: number;
}

export interface SellerFulfillmentShareResult {
  fbaPercent: number;
  fbmPercent: number;
  amazon1pPercent: number;
  isAmazon1PRisk: boolean;
  riskAlertMessage?: string;
}

/**
 * Calculates Herfindahl-Hirschman Index (HHI) for brand market dominance.
 * HHI = sum((Brand Share %)^2)
 * Thresholds:
 * - HHI < 1,500: Highly fragmented market (Ideal for Private Label entry)
 * - 1,500 <= HHI <= 2,500: Moderately concentrated
 * - HHI > 2,500: Dominated by 1-2 mega-brands (High Risk / Gatekeeper Warning)
 */
export function calculateBrandHHI(items: BrandShareInput[]): HHIResult {
  if (!items || items.length === 0) {
    return {
      hhi: 0,
      classification: 'Highly Fragmented',
      description: 'No brand data provided.',
      isHighRisk: false,
      brandShares: []
    };
  }

  // Aggregate total sales or revenue per brand
  const brandTotals: Record<string, number> = {};
  let totalVolume = 0;

  items.forEach(item => {
    const val = item.salesVolume ?? item.revenue ?? 1;
    const brandName = (item.brand || 'Unknown').trim();
    brandTotals[brandName] = (brandTotals[brandName] || 0) + val;
    totalVolume += val;
  });

  if (totalVolume <= 0) {
    return {
      hhi: 0,
      classification: 'Highly Fragmented',
      description: 'Zero total sales volume across brands.',
      isHighRisk: false,
      brandShares: []
    };
  }

  const brandShares = Object.entries(brandTotals).map(([brand, volume]) => {
    const sharePercent = (volume / totalVolume) * 100;
    const contributionToHHI = Math.pow(sharePercent, 2);
    return {
      brand,
      sharePercent: Math.round(sharePercent * 10) / 10,
      contributionToHHI: Math.round(contributionToHHI * 10) / 10
    };
  }).sort((a, b) => b.sharePercent - a.sharePercent);

  const rawHHI = brandShares.reduce((acc, b) => acc + Math.pow(b.sharePercent, 2), 0);
  const hhi = Math.round(rawHHI);

  let classification: HHIClassification = 'Highly Fragmented';
  let description = 'Highly fragmented market (Ideal for Private Label entry).';
  let isHighRisk = false;

  if (hhi > 2500) {
    classification = 'Dominated / High Risk';
    description = 'Dominated by 1–2 mega-brands (High Risk / Gatekeeper Warning).';
    isHighRisk = true;
  } else if (hhi >= 1500) {
    classification = 'Moderately Concentrated';
    description = 'Moderately concentrated market structure.';
    isHighRisk = false;
  }

  return {
    hhi,
    classification,
    description,
    isHighRisk,
    brandShares
  };
}

/**
 * Calculates FBA vs. FBM vs. Amazon 1P Vendor Share across Page 1 listings.
 * Flags an instant risk alert if Amazon 1P occupies >40% of Page 1 sales velocity.
 */
export function calculateSellerFulfillmentShare(items: SellerListingInput[]): SellerFulfillmentShareResult {
  if (!items || items.length === 0) {
    return {
      fbaPercent: 0,
      fbmPercent: 0,
      amazon1pPercent: 0,
      isAmazon1PRisk: false
    };
  }

  let totalWeight = 0;
  let fbaWeight = 0;
  let fbmWeight = 0;
  let amazon1pWeight = 0;

  items.forEach(item => {
    const w = item.salesVolume ?? item.revenue ?? 1;
    totalWeight += w;

    const ful = (item.fulfillment || '').toUpperCase();
    const is1P = item.isAmazon1P || ful === 'AMAZON' || ful === '1P' || ful.includes('AMAZON.COM');

    if (is1P) {
      amazon1pWeight += w;
    } else if (ful === 'FBM' || ful === 'MERCHANT') {
      fbmWeight += w;
    } else {
      // Default to FBA
      fbaWeight += w;
    }
  });

  if (totalWeight <= 0) {
    return {
      fbaPercent: 0,
      fbmPercent: 0,
      amazon1pPercent: 0,
      isAmazon1PRisk: false
    };
  }

  const fbaPercent = Math.round((fbaWeight / totalWeight) * 100);
  const fbmPercent = Math.round((fbmWeight / totalWeight) * 100);
  const amazon1pPercent = Math.round((amazon1pWeight / totalWeight) * 100);
  const isAmazon1PRisk = amazon1pPercent > 40;

  return {
    fbaPercent,
    fbmPercent,
    amazon1pPercent,
    isAmazon1PRisk,
    riskAlertMessage: isAmazon1PRisk
      ? `🚨 Instant Risk Alert: Amazon 1P Vendor occupies ${amazon1pPercent}% (>40%) of Page 1 sales velocity. High Buy-Box suppression & pricing squeeze risk!`
      : undefined
  };
}

import { calculateRelevancyGap } from "./titleIntentParser";

export interface ScorecardInputParams {
  searchVolume?: number;
  searchVolumeSource?: string;
  searchVolumeConfidence?: 'High' | 'Medium' | 'Low' | 'Incomplete';
  notInTitlePercent?: number;
  avgPrice?: number;
  top3ReviewMoat?: number;
  reviewDefectCount?: number;
  isEvergreen?: boolean;
  isGatedCategory?: boolean;
  isFragileOrHazmat?: boolean;
  profileName?: ScoringProfileName;
  sourceStream?: string;
  listings?: Array<{ title: string; price?: number; rating?: number; reviewCount?: number; boughtPastMonth?: number; isSponsored?: boolean; category?: string }>;
  query?: string;
}

/**
 * Calculates the explainable 7-dimension viability scorecard
 */
export function calculateViabilityScorecard(params: ScorecardInputParams): ViabilityScorecardResult {
  const profileName = params.profileName || 'default';
  const profile = WEIGHTING_PROFILES[profileName] || WEIGHTING_PROFILES['default'];
  const w = profile.weights;

  const missingEvidenceWarnings: string[] = [];
  let isComplete = true;

  // If input listings array is explicitly passed as empty or blocked:
  if (Array.isArray(params.listings) && params.listings.length === 0) {
    const emptyDim = (key: string, label: string, weight: number): ScorecardDimensionScore => ({
      dimensionKey: key,
      dimensionLabel: label,
      rawScore: 0,
      weight,
      weightedScore: 0,
      maxPoints: Math.round(weight * 100 * 100) / 100,
      pointsAwarded: 0,
      source: 'Awaiting Live Data',
      confidence: 'Incomplete',
      explanation: 'No live listings available for analysis.'
    });

    return {
      overallScore: 0,
      opportunityTier: 'Incomplete Data',
      statusBadge: 'AWAITING_LIVE_DATA',
      isComplete: false,
      isConfidenceCapped: false,
      modelVersion: SCORECARD_MODEL_VERSION,
      profileName,
      dimensions: {
        demandConfidence: emptyDim('demandConfidence', 'Demand Confidence', w.demandConfidence),
        marketAccessibility: emptyDim('marketAccessibility', 'Market Accessibility', w.marketAccessibility),
        relevancyGap: emptyDim('relevancyGap', 'Relevancy / Listing Gap', w.relevancyGap),
        reviewDefectOpportunity: emptyDim('reviewDefectOpportunity', 'Review-Defect Opportunity', w.reviewDefectOpportunity),
        financialViability: emptyDim('financialViability', 'Financial Viability', w.financialViability),
        trendSeasonalityRisk: emptyDim('trendSeasonalityRisk', 'Trend / Seasonality Risk', w.trendSeasonalityRisk),
        operationalComplianceRisk: emptyDim('operationalComplianceRisk', 'Operational & Compliance Risk', w.operationalComplianceRisk)
      },
      explanations: [],
      missingEvidenceWarnings: ['Awaiting live data: Input listings array is empty or blocked.'],
      recordedAssumptions: {
        searchVolume: 0,
        avgPrice: 0,
        notInTitlePercent: 0,
        top3ReviewMoat: 0,
        reviewDefectCount: 0,
        isEvergreen: true,
        isGatedCategory: false,
        dataConfidenceTier: '0%'
      }
    };
  }

  // Calculate metrics from live listings array when available
  let calculatedAvgPrice = params.avgPrice;
  let calculatedReviewMoat = params.top3ReviewMoat;
  let calculatedNotInTitlePercent = params.notInTitlePercent;

  if (params.listings && params.listings.length > 0) {
    const validPrices = params.listings.map(l => l.price || 0).filter(p => p > 0);
    if (validPrices.length > 0) {
      calculatedAvgPrice = Number((validPrices.reduce((a, b) => a + b, 0) / validPrices.length).toFixed(2));
    }

    const top3 = params.listings.slice(0, 3);
    if (top3.length > 0) {
      const top3Revs = top3.map(l => l.reviewCount || 0);
      calculatedReviewMoat = Math.round(top3Revs.reduce((a, b) => a + b, 0) / top3.length);
    }

    if (params.query) {
      const gapRes = calculateRelevancyGap(params.listings, params.query);
      calculatedNotInTitlePercent = gapRes.relevancyGapPercent;
    }
  }

  // Check mandatory inputs
  if (params.searchVolume === undefined || params.searchVolume === null) {
    missingEvidenceWarnings.push("Missing Search Volume: Volume data required for precise demand scoring.");
    isComplete = false;
  }
  if (calculatedAvgPrice === undefined || calculatedAvgPrice === null) {
    missingEvidenceWarnings.push("Missing Average Price: Pricing data required for financial viability score.");
    isComplete = false;
  }
  if (calculatedNotInTitlePercent === undefined || calculatedNotInTitlePercent === null) {
    missingEvidenceWarnings.push("Missing Title Relevancy Data: SERP title gap analysis missing.");
    isComplete = false;
  }

  const vol = params.searchVolume ?? 0;
  const price = calculatedAvgPrice ?? 0;
  const notInTitle = calculatedNotInTitlePercent ?? 0;
  const reviewMoat = calculatedReviewMoat ?? 350;
  const defectCount = params.reviewDefectCount ?? 3;
  const isEvergreen = params.isEvergreen ?? true;
  const isGated = params.isGatedCategory ?? false;
  const isHazmat = params.isFragileOrHazmat ?? false;
  const volConfidence = params.searchVolumeConfidence || (params.sourceStream === 'direct-observed' || params.sourceStream === 'provider-derived' ? 'High' : 'Medium');

  // --- Dimension 1: Demand Confidence ---
  let demandRaw = 0;
  if (vol >= 30000) demandRaw = 100;
  else if (vol >= 15000) demandRaw = 85;
  else if (vol >= 6000) demandRaw = 70;
  else if (vol >= 2500) demandRaw = 55;
  else if (vol >= 800) demandRaw = 38;
  else if (vol > 0) demandRaw = 20;
  else demandRaw = 0;

  const demandInputs: ScorecardEvidenceInput[] = [
    { name: 'Monthly Search Volume', value: vol, source: params.searchVolumeSource || 'Market Estimator', confidence: volConfidence, pointsDelta: Math.round(demandRaw * w.demandConfidence), note: `Evaluated ${vol.toLocaleString()} searches/mo` }
  ];

  // --- Dimension 2: Market Accessibility (Review Moat & Competition) ---
  let accessRaw = 70;
  if (reviewMoat > 5000) accessRaw = 0;
  else if (reviewMoat > 2500) accessRaw = 10;
  else if (reviewMoat > 1000) accessRaw = 20;
  else if (reviewMoat > 500) accessRaw = 30;
  else if (reviewMoat > 200) accessRaw = 70;
  else accessRaw = 95;

  const accessInputs: ScorecardEvidenceInput[] = [
    { name: 'Top 3 Competitor Review Moat', value: reviewMoat, source: 'SERP Snapshot Analysis', confidence: 'High', pointsDelta: Math.round(accessRaw * w.marketAccessibility), note: `Avg top 3 review count: ${reviewMoat.toLocaleString()}` }
  ];

  // --- Dimension 3: Relevancy / Listing Gap ---
  let gapRaw = 0;
  if (notInTitle >= 80) gapRaw = 100;
  else if (notInTitle >= 70) gapRaw = 88;
  else if (notInTitle >= 60) gapRaw = 72;
  else if (notInTitle >= 45) gapRaw = 55;
  else if (notInTitle >= 30) gapRaw = 35;
  else gapRaw = 15;

  const gapInputs: ScorecardEvidenceInput[] = [
    { name: 'Title Miss Rate (Not in Title %)', value: `${notInTitle}%`, source: 'SERP Title Analysis', confidence: 'High', pointsDelta: Math.round(gapRaw * w.relevancyGap), note: `${notInTitle}% of top competitors missing exact keyword in title` }
  ];

  // --- Dimension 4: Review-Defect Opportunity ---
  let defectRaw = Math.min(100, defectCount * 25);
  if (defectCount === 0) defectRaw = 30;

  const defectInputs: ScorecardEvidenceInput[] = [
    { name: 'Unmet Customer Defect Signals', value: defectCount, source: 'Review Mining Engine', confidence: 'Medium', pointsDelta: Math.round(defectRaw * w.reviewDefectOpportunity), note: `Identified ${defectCount} distinct complaint clusters` }
  ];

  // --- Dimension 5: Financial Viability ---
  let priceRaw = 50;
  if (price >= 25 && price <= 65) priceRaw = 100; // Sweet spot
  else if (price >= 18 && price < 25) priceRaw = 80;
  else if (price > 65 && price <= 95) priceRaw = 75;
  else if (price >= 12 && price < 18) priceRaw = 50;
  else if (price > 95) priceRaw = 60;
  else priceRaw = 25; // < $12 low margin risk

  const priceInputs: ScorecardEvidenceInput[] = [
    { name: 'Average Selling Price ($)', value: `$${price.toFixed(2)}`, source: 'SERP Pricing Analysis', confidence: 'High', pointsDelta: Math.round(priceRaw * w.financialViability), note: price >= 25 && price <= 65 ? 'In ideal $25-$65 margin sweet spot' : 'Outside optimal margin range' }
  ];

  // --- Dimension 6: Trend / Seasonality Risk ---
  let trendRaw = isEvergreen ? 90 : 45;
  const trendInputs: ScorecardEvidenceInput[] = [
    { name: 'Evergreen Demand Profile', value: isEvergreen, source: 'Linguistic & Trend Classifier', confidence: 'High', pointsDelta: Math.round(trendRaw * w.trendSeasonalityRisk), note: isEvergreen ? 'Stable year-round demand' : 'Seasonal / Fad risk detected' }
  ];

  // --- Dimension 7: Operational / Compliance Risk ---
  let opsRaw = 100;
  if (isGated) opsRaw -= 40;
  if (isHazmat) opsRaw -= 50;
  opsRaw = Math.max(10, opsRaw);

  const opsInputs: ScorecardEvidenceInput[] = [
    { name: 'Gated / Hazmat / Complexity Check', value: !isGated && !isHazmat ? 'Clean' : 'Restricted', source: 'Compliance Engine', confidence: 'High', pointsDelta: Math.round(opsRaw * w.operationalComplianceRisk), note: isGated || isHazmat ? 'Requires gating approval or hazmat review' : 'Standard unrestricted category' }
  ];

  const buildDim = (key: string, label: string, raw: number, weight: number, inputs: ScorecardEvidenceInput[]): ScorecardDimensionScore => {
    const weightedScore = Number((raw * weight).toFixed(2));
    const pointsAwarded = Math.round(raw * weight * 100) / 100;
    return {
      dimensionKey: key,
      dimensionLabel: label,
      rawScore: raw,
      weight,
      weightedScore,
      maxPoints: Math.round(weight * 100 * 100) / 100,
      pointsAwarded,
      source: inputs[0]?.source || 'Model',
      confidence: inputs[0]?.confidence || 'Medium',
      explanation: inputs[0]?.note || ''
    };
  };

  const dimensions = {
    demandConfidence: buildDim('demandConfidence', 'Demand Confidence', demandRaw, w.demandConfidence, demandInputs),
    marketAccessibility: buildDim('marketAccessibility', 'Market Accessibility', accessRaw, w.marketAccessibility, accessInputs),
    relevancyGap: buildDim('relevancyGap', 'Relevancy / Listing Gap', gapRaw, w.relevancyGap, gapInputs),
    reviewDefectOpportunity: buildDim('reviewDefectOpportunity', 'Review-Defect Opportunity', defectRaw, w.reviewDefectOpportunity, defectInputs),
    financialViability: buildDim('financialViability', 'Financial Viability', priceRaw, w.financialViability, priceInputs),
    trendSeasonalityRisk: buildDim('trendSeasonalityRisk', 'Trend / Seasonality Risk', trendRaw, w.trendSeasonalityRisk, trendInputs),
    operationalComplianceRisk: buildDim('operationalComplianceRisk', 'Operational & Compliance Risk', opsRaw, w.operationalComplianceRisk, opsInputs)
  };

  let computedOverall = Object.values(dimensions).reduce((acc, dim) => acc + dim.pointsAwarded, 0);
  computedOverall = Math.min(100, Math.max(0, Math.round(computedOverall)));

  // --- Heavy Review Moat Penalty & Score Capping ---
  if (reviewMoat >= 2500) {
    computedOverall = Math.min(55, computedOverall - 20);
    missingEvidenceWarnings.push("Competitor Moat Penalty: Score capped at 55 due to extreme competitor review moat (2500+ reviews).");
  } else if (reviewMoat >= 1000) {
    computedOverall = Math.min(62, computedOverall - 15);
    missingEvidenceWarnings.push("Competitor Moat Penalty: Score capped at 62 due to strong competitor review moat (1000+ reviews).");
  } else if (reviewMoat >= 500) {
    computedOverall = Math.min(68, computedOverall - 10);
    missingEvidenceWarnings.push("Competitor Moat Penalty: Score capped at 68 due to high competitor review moat (500+ reviews).");
  }

  // --- Conservative Treatment of Uncertain Data ---
  let isConfidenceCapped = false;
  if (volConfidence === 'Low' || params.sourceStream === 'heuristic-fallback') {
    if (computedOverall > 75) {
      computedOverall = 75; // Low-confidence estimates cannot produce top-tier recommendations on their own
      isConfidenceCapped = true;
      missingEvidenceWarnings.push("Uncertainty Penalty: Overall score capped at 75 due to low-confidence evidence stream (heuristic fallback or missing observed verification).");
    }
  }

  if (!isComplete) {
    computedOverall = Math.min(40, computedOverall);
  }

  // Opportunity Tier classification (Strict enforcement of "Prime Gap" threshold)
  let opportunityTier: ViabilityScorecardResult['opportunityTier'] = 'Low / Saturated';
  let statusBadge = '⚠️ SATURATED';

  if (!isComplete) {
    opportunityTier = 'Incomplete Data';
    statusBadge = '❓ INCOMPLETE';
  } else if (computedOverall >= 85 && notInTitle >= 70 && vol >= 1000 && volConfidence !== 'Low' && !isConfidenceCapped) {
    opportunityTier = 'Prime Gap';
    statusBadge = '🎯 PRIME GAP FOUND';
  } else if (computedOverall >= 68 || (notInTitle >= 65 && vol >= 800)) {
    opportunityTier = 'Strong Opportunity';
    statusBadge = '🔥 STRONG OPPORTUNITY';
  } else if (computedOverall >= 45) {
    opportunityTier = 'Moderate Opportunity';
    statusBadge = '⚡ MODERATE';
  } else {
    opportunityTier = 'Low / Saturated';
    statusBadge = '⚠️ SATURATED';
  }

  const explanations: ScorecardExplanationItem[] = [
    { dimensionKey: 'demandConfidence', dimensionLabel: 'Demand Confidence', inputs: demandInputs, warnings: volConfidence === 'Low' ? ['Low confidence demand estimate'] : [] },
    { dimensionKey: 'marketAccessibility', dimensionLabel: 'Market Accessibility', inputs: accessInputs, warnings: reviewMoat > 4000 ? ['High review barrier to entry'] : [] },
    { dimensionKey: 'relevancyGap', dimensionLabel: 'Relevancy / Listing Gap', inputs: gapInputs, warnings: notInTitle < 45 ? ['Low title gap opportunity'] : [] },
    { dimensionKey: 'reviewDefectOpportunity', dimensionLabel: 'Review-Defect Opportunity', inputs: defectInputs, warnings: defectCount === 0 ? ['No review defects found'] : [] },
    { dimensionKey: 'financialViability', dimensionLabel: 'Financial Viability', inputs: priceInputs, warnings: price < 15 ? ['Low selling price margin risk'] : [] },
    { dimensionKey: 'trendSeasonalityRisk', dimensionLabel: 'Trend / Seasonality Risk', inputs: trendInputs, warnings: !isEvergreen ? ['Seasonal demand risk'] : [] },
    { dimensionKey: 'operationalComplianceRisk', dimensionLabel: 'Operational & Compliance Risk', inputs: opsInputs, warnings: isGated || isHazmat ? ['Gated or hazmat restrictions apply'] : [] }
  ];

  return {
    overallScore: computedOverall,
    opportunityTier,
    statusBadge,
    isComplete,
    isConfidenceCapped,
    modelVersion: SCORECARD_MODEL_VERSION,
    profileName,
    dimensions,
    explanations,
    missingEvidenceWarnings,
    recordedAssumptions: {
      searchVolume: vol,
      avgPrice: price,
      notInTitlePercent: notInTitle,
      top3ReviewMoat: reviewMoat,
      reviewDefectCount: defectCount,
      isEvergreen,
      isGatedCategory: isGated,
      dataConfidenceTier: volConfidence
    }
  };
}
