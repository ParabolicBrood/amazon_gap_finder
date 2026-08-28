// Amazon FBA Category BSR-to-Sales Decay Curve Parameters
// Formula: Daily Units = a * (BSR ^ -b)
export interface CategoryBSRDecayParams {
  category: string;
  a: number; // Scale constant
  b: number; // Power decay exponent
  avgReviewRate: number; // Typically 0.015 - 0.025 (1.5% - 2.5% of buyers leave a review)
  standardReferralFeePercent: number; // Typically 0.15 (15%)
  avgReturnRatePercent: number; // 2.5% - 5.5%
}

export interface CompetitorXRayItem {
  asin: string;
  title: string;
  brand: string;
  price: number;
  bsr: number;
  category: string;
  rating: number;
  reviewCount: number;
  reviewVelocityWeekly: number; // New reviews per week
  estimatedDailySalesUnits: number;
  estimatedMonthlyRevenue: number;
  isFBA: boolean;
  fulfillment?: 'FBA' | 'FBM' | 'Amazon';
  isSponsored?: boolean;
  listingQualityScore: number; // 0 - 10 (LQS)
  imagesCount: number;
  hasVideo: boolean;
  hasAplusContent: boolean;
  bulletPointsCount: number;
  hasShortBullets: boolean;
  assetGaps: string[];
  dimensionsInches: { length: number; width: number; height: number };
  weightLbs: number;
  sizeTier: 'Small Standard' | 'Large Standard (12oz)' | 'Large Standard (1.5lb)' | 'Large Standard (2lb)' | 'Small Oversize';
  fbaFees: {
    referralFee: number;
    pickAndPackFee: number;
    monthlyStorageFeeNormal: number; // Jan - Sep
    monthlyStorageFeeQ4: number; // Oct - Dec
    inboundShippingEst: number;
    totalFbaFee: number;
  };
  netProfitMargin: number; // At current price and standard 20% COGS
  daysActiveOnAmazon: number;
}

export interface PPCKeywordIntelligence {
  keyword: string;
  searchVolume: number;
  estimatedSFR: number;
  keywordDifficultyScore: number; // 0 - 100 (KDI)
  difficultyTier: 'Easy (<30)' | 'Moderate (30-55)' | 'Competitive (55-75)' | 'Fierce (75+)';
  suggestedExactBid: number;
  minTopSearchBid: number;
  maxTopSearchBid: number;
  broadBid: number;
  phraseBid: number;
  estimatedConversionRate: number; // 8% - 18%
  targetACOS: number; // Target e.g. 28%
  breakEvenCPC: number; // Price * Margin% * CVR
  estimatedDailyClicksToRank: number;
  estimatedMonthlyPpcSpend: number;
  competingAsinsCount: number;
  bidDistribution: {
    p25: number;
    p50: number;
    p75: number;
    p90: number;
  };
}

export interface PricingElasticityModel {
  currentPrice: number;
  minimumViablePrice: number; // Lowest price before losing money (Break-even with 0% margin)
  targetRecommendedPrice: number; // 30%+ net margin sweet spot
  premiumPrice: number; // Top quartile brand positioning
  priceElasticityScore: number; // e.g. -1.45 (Unit demand sensitivity)
  mapPricePolicy: {
    hasStrictMAP: boolean;
    suggestedMAP: number;
    suppressionRiskLevel: 'Low' | 'Medium' | 'High';
  };
  marginCurve: Array<{
    price: number;
    netProfit: number;
    marginPercent: number;
    roiPercent: number;
    estimatedDailySales: number;
    estimatedMonthlyProfit: number;
  }>;
}

export interface XRayAnalysisResult {
  searchQuery: string;
  category: string;
  totalEstMonthlyRevenue: number;
  avgEstMonthlyRevenue: number;
  totalEstMonthlySalesUnits: number;
  avgSellingPrice: number;
  avgBSR: number;
  avgReviews: number;
  avgRating: number;
  avgReviewVelocityWeekly: number;
  brandConcentrationTop3Percent: number;
  serpSlotDensity: {
    organicCount: number;
    sponsoredCount: number;
    organicRatioPct: number;
    sponsoredRatioPct: number;
  };
  assetGapSummary: {
    missingVideoPct: number;
    lessThan6ImagesPct: number;
    shortBulletsPct: number;
    missingAplusPct: number;
  };
  items: CompetitorXRayItem[];
  bsrFormulaDescription: string;
  ppcSummary: {
    avgSuggestedCPC: number;
    avgDifficultyScore: number;
    difficultyTier: string;
  };
}
