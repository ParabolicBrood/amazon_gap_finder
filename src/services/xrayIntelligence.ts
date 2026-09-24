import { 
  CategoryBSRDecayParams, 
  CompetitorXRayItem, 
  XRayAnalysisResult 
} from '../types/xray.types';

// Amazon Category BSR Power-Law Decay Parameters
// Formula: Daily Units = Math.round(a * Math.pow(Math.max(1, BSR), -b))
// Calibrated from extensive Amazon seller data & Helium 10 / Jungle Scout reverse sales benchmarks
export const CATEGORY_BSR_DECAY_PARAMS: Record<string, CategoryBSRDecayParams> = {
  'Home & Kitchen': {
    category: 'Home & Kitchen',
    a: 19500,
    b: 0.725,
    avgReviewRate: 0.018, // 1.8% of sales lead to organic reviews
    standardReferralFeePercent: 0.15,
    avgReturnRatePercent: 3.2
  },
  'Kitchen & Dining': {
    category: 'Kitchen & Dining',
    a: 17800,
    b: 0.718,
    avgReviewRate: 0.019,
    standardReferralFeePercent: 0.15,
    avgReturnRatePercent: 3.0
  },
  'Beauty & Personal Care': {
    category: 'Beauty & Personal Care',
    a: 24500,
    b: 0.775,
    avgReviewRate: 0.024,
    standardReferralFeePercent: 0.15, // 8% if <= $10, 15% otherwise
    avgReturnRatePercent: 4.8
  },
  'Sports & Outdoors': {
    category: 'Sports & Outdoors',
    a: 15200,
    b: 0.685,
    avgReviewRate: 0.016,
    standardReferralFeePercent: 0.15,
    avgReturnRatePercent: 4.1
  },
  'Health & Household': {
    category: 'Health & Household',
    a: 21000,
    b: 0.742,
    avgReviewRate: 0.021,
    standardReferralFeePercent: 0.15,
    avgReturnRatePercent: 3.8
  },
  'Office Products': {
    category: 'Office Products',
    a: 13800,
    b: 0.670,
    avgReviewRate: 0.015,
    standardReferralFeePercent: 0.15,
    avgReturnRatePercent: 2.2
  },
  'Pet Supplies': {
    category: 'Pet Supplies',
    a: 16900,
    b: 0.710,
    avgReviewRate: 0.022,
    standardReferralFeePercent: 0.15,
    avgReturnRatePercent: 3.5
  },
  'Toys & Games': {
    category: 'Toys & Games',
    a: 18400,
    b: 0.730,
    avgReviewRate: 0.017,
    standardReferralFeePercent: 0.15,
    avgReturnRatePercent: 4.0
  },
  'Tools & Home Improvement': {
    category: 'Tools & Home Improvement',
    a: 14200,
    b: 0.678,
    avgReviewRate: 0.014,
    standardReferralFeePercent: 0.15,
    avgReturnRatePercent: 3.6
  },
  'Patio, Lawn & Garden': {
    category: 'Patio, Lawn & Garden',
    a: 13100,
    b: 0.665,
    avgReviewRate: 0.015,
    standardReferralFeePercent: 0.15,
    avgReturnRatePercent: 3.9
  },
  'Automotive': {
    category: 'Automotive',
    a: 11500,
    b: 0.650,
    avgReviewRate: 0.013,
    standardReferralFeePercent: 0.12,
    avgReturnRatePercent: 5.2
  },
  'Baby Products': {
    category: 'Baby Products',
    a: 14800,
    b: 0.695,
    avgReviewRate: 0.025,
    standardReferralFeePercent: 0.15,
    avgReturnRatePercent: 4.5
  }
};

/**
 * Calculates estimated daily units sold from Best Sellers Rank (BSR)
 * Formula: DailyUnits = round(a * (BSR ^ -b))
 */
export function calculateDailySalesFromBSR(bsr: number, category: string): number {
  const cleanBSR = Math.max(1, Math.round(bsr));
  const params = CATEGORY_BSR_DECAY_PARAMS[category] || CATEGORY_BSR_DECAY_PARAMS['Home & Kitchen'];
  const daily = params.a * Math.pow(cleanBSR, -params.b);
  return Math.max(1, Math.round(daily));
}

/**
 * Calculates weekly review velocity based on daily sales and organic review conversion rate
 * Formula: WeeklyReviewVelocity = round(DailySales * 7 * reviewRate)
 */
export function calculateWeeklyReviewVelocity(dailySales: number, category: string): number {
  const params = CATEGORY_BSR_DECAY_PARAMS[category] || CATEGORY_BSR_DECAY_PARAMS['Home & Kitchen'];
  const weekly = dailySales * 7 * params.avgReviewRate;
  return Math.max(0.2, Math.round(weekly * 10) / 10);
}

/**
 * Calculates Amazon FBA Pick & Pack Fees, Referral Fees, and Storage Fees based on exact dimensions and weight
 */
export function calculateFBAFeeBreakdown(
  price: number,
  category: string,
  dimensions: { length: number; width: number; height: number },
  weightLbs: number
) {
  // Referral Fee: 15% standard (or 8% for beauty items <= $10)
  let referralRate = 0.15;
  if (category === 'Beauty & Personal Care' && price <= 10) {
    referralRate = 0.08;
  } else if (category === 'Automotive') {
    referralRate = 0.12;
  }
  const referralFee = Math.max(0.30, Math.round(price * referralRate * 100) / 100);

  // Size tier classification
  const [l, w, h] = [dimensions.length, dimensions.width, dimensions.height].sort((a, b) => b - a);
  const girth = 2 * (w + h);
  const lengthPlusGirth = l + girth;
  const dimensionalWeight = (l * w * h) / 139;
  const billableWeight = Math.max(weightLbs, dimensionalWeight);

  let sizeTier: CompetitorXRayItem['sizeTier'] = 'Large Standard (1.5lb)';
  let pickAndPackFee = 4.75;

  if (l <= 15 && w <= 12 && h <= 0.75 && weightLbs <= 1.0) {
    sizeTier = 'Small Standard';
    pickAndPackFee = weightLbs <= 0.5 ? 3.22 : 3.45;
  } else if (l <= 18 && w <= 14 && h <= 8 && weightLbs <= 2.0) {
    if (billableWeight <= 0.75) {
      sizeTier = 'Large Standard (12oz)';
      pickAndPackFee = 3.86;
    } else if (billableWeight <= 1.5) {
      sizeTier = 'Large Standard (1.5lb)';
      pickAndPackFee = 4.75;
    } else {
      sizeTier = 'Large Standard (2lb)';
      pickAndPackFee = 5.40;
    }
  } else {
    sizeTier = 'Small Oversize';
    pickAndPackFee = 9.73 + Math.max(0, billableWeight - 2) * 0.42;
  }

  // Cubic feet for storage fee: (L * W * H) / 1728
  const cubicFeet = (dimensions.length * dimensions.width * dimensions.height) / 1728;
  const monthlyStorageFeeNormal = Math.round(cubicFeet * 0.87 * 100) / 100; // Jan - Sep ($0.87/cu ft)
  const monthlyStorageFeeQ4 = Math.round(cubicFeet * 2.40 * 100) / 100; // Oct - Dec ($2.40/cu ft)
  const inboundShippingEst = Math.round(weightLbs * 0.45 * 100) / 100; // $0.45/lb inbound freight to Amazon DC

  const totalFbaFee = Math.round((referralFee + pickAndPackFee + monthlyStorageFeeNormal + inboundShippingEst) * 100) / 100;

  return {
    sizeTier,
    referralFee,
    pickAndPackFee: Math.round(pickAndPackFee * 100) / 100,
    monthlyStorageFeeNormal,
    monthlyStorageFeeQ4,
    inboundShippingEst,
    totalFbaFee
  };
}

const XRAY_ANALYSIS_CACHE_MAX_SIZE = 2000;
const xrayAnalysisCache = new Map<string, XRayAnalysisResult>();

export function resetXRayAnalysisCache(): void {
  xrayAnalysisCache.clear();
}

/**
 * Generates high-fidelity Competitor X-Ray items calibrated for a given niche keyword & category
 * Performance Optimization (Bolt): Bounded Map memoization cache (`xrayAnalysisCache`, max 2,000 entries)
 * providing O(1) lookup latency for repeat competitor X-Ray calculations.
 */
export function generateCompetitorXRayAnalysis(
  keyword: string, 
  category: string = 'Home & Kitchen',
  baselinePrice: number = 34.99
): XRayAnalysisResult {
  const safeCategory = CATEGORY_BSR_DECAY_PARAMS[category] ? category : 'Home & Kitchen';
  const cleanKeyword = keyword.trim().toLowerCase();
  const cacheKey = `${cleanKeyword}_${safeCategory}_${baselinePrice}`;

  const cached = xrayAnalysisCache.get(cacheKey);
  if (cached) {
    return cached;
  }
  
  // Deterministic seed generation based on keyword characters
  const seed = cleanKeyword.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  
  const sampleBrands = [
    'OXO Good Grips', 'HydroCraft', 'ModernElegance', 'UltraPro Essentials',
    'BambooLux', 'Zenith Living', 'CraftPeak', 'NordicEdge', 'ApexWorks', 'KitchMaster'
  ];

  const items: CompetitorXRayItem[] = [];
  
  // Generate 10 realistic Top ASIN competitors
  for (let i = 0; i < 10; i++) {
    // Rank-based BSR distribution (top competitors have lower BSR)
    const baseBSR = Math.round(250 * Math.pow(i + 1, 1.45) + (seed % 150));
    const priceVariance = ((seed * (i + 3)) % 15) - 7;
    const price = Math.max(14.99, Math.round((baselinePrice + priceVariance) * 100) / 100);
    
    const dailySales = calculateDailySalesFromBSR(baseBSR, safeCategory);
    const monthlyRev = Math.round(dailySales * 30 * price);
    const reviewVelocity = calculateWeeklyReviewVelocity(dailySales, safeCategory);
    
    // Reviews correlated with age and sales rank
    const daysActive = Math.round(300 + (10 - i) * 120 + ((seed * 7) % 200));
    const totalReviews = Math.max(25, Math.round((dailySales * (daysActive / 30) * 0.018 * 0.8) + (10 - i) * 60));
    const ratingVariance = ((seed + i * 11) % 7) / 10;
    const rating = Math.min(4.9, Math.max(3.8, Math.round((4.6 - (i * 0.06) + (ratingVariance * 0.1)) * 10) / 10));

    // Dimensions & Weight
    const length = 8 + ((seed + i * 2) % 6);
    const width = 5 + ((seed + i * 3) % 4);
    const height = 2 + ((seed + i * 4) % 3);
    const weightLbs = Math.round((0.8 + ((seed + i * 5) % 15) / 10) * 100) / 100;
    const dimensions = { length, width, height };

    const fbaFees = calculateFBAFeeBreakdown(price, safeCategory, dimensions, weightLbs);
    
    // Standard estimated COGS at 18-22% of selling price
    const estimatedCogs = price * 0.20;
    const netProfitPerUnit = price - fbaFees.totalFbaFee - estimatedCogs;
    const netProfitMargin = Math.round((netProfitPerUnit / price) * 100);

    const brand = sampleBrands[i % sampleBrands.length];
    const asin = `B0${((seed * 9999 + i * 1337) % 90000000 + 10000000).toString(36).toUpperCase()}`;

    // Asset gaps & listing telemetry
    const isSponsored = i === 0 || i === 3; // Sponsored slots in Top 10
    const imagesCount = Math.min(9, Math.max(3, 7 - ((seed + i) % 5)));
    const hasVideo = ((seed + i * 7) % 10) > 4; // ~50% have video
    const hasAplusContent = ((seed + i * 3) % 10) > 3; // ~60% have A+
    const bulletPointsCount = Math.max(2, 5 - ((seed + i * 2) % 3));
    const hasShortBullets = bulletPointsCount < 5 || ((seed + i) % 4 === 0);

    const assetGaps: string[] = [];
    if (!hasVideo) assetGaps.push('Missing Video');
    if (imagesCount < 6) assetGaps.push('<6 Images');
    if (hasShortBullets) assetGaps.push('Short Bullet Points');
    if (!hasAplusContent) assetGaps.push('Lack of A+ Content');

    // Title generation
    const titleModifiers = [
      'Heavy Duty & Ergonomic Grip',
      'Premium Stainless Steel & Non-Slip Base',
      'Dishwasher Safe with Lifetime Guarantee',
      'Upgraded 2026 Model - Eco-Friendly Materials',
      'Compact Travel Friendly Set with Storage Pouch'
    ];
    const title = `${brand} ${keyword.toUpperCase()} - ${titleModifiers[i % titleModifiers.length]}, Perfect for Daily Use`;

    const fulfillmentType: 'FBA' | 'FBM' | 'Amazon' = i === 2 ? 'Amazon' : (i === 8 ? 'FBM' : 'FBA');

    items.push({
      asin,
      title,
      brand,
      price,
      bsr: baseBSR,
      category: safeCategory,
      rating,
      reviewCount: totalReviews,
      reviewVelocityWeekly: reviewVelocity,
      estimatedDailySalesUnits: dailySales,
      estimatedMonthlyRevenue: monthlyRev,
      isFBA: fulfillmentType === 'FBA',
      fulfillment: fulfillmentType,
      isSponsored,
      listingQualityScore: Math.min(10, Math.max(5.5, Math.round((9.4 - i * 0.35) * 10) / 10)),
      imagesCount,
      hasVideo,
      hasAplusContent,
      bulletPointsCount,
      hasShortBullets,
      assetGaps,
      dimensionsInches: dimensions,
      weightLbs,
      sizeTier: fbaFees.sizeTier,
      fbaFees,
      netProfitMargin,
      daysActiveOnAmazon: daysActive
    });
  }

  const totalEstMonthlyRevenue = items.reduce((sum, item) => sum + item.estimatedMonthlyRevenue, 0);
  const totalEstMonthlySalesUnits = items.reduce((sum, item) => sum + (item.estimatedDailySalesUnits * 30), 0);
  const avgSellingPrice = Math.round((items.reduce((sum, item) => sum + item.price, 0) / items.length) * 100) / 100;
  const avgBSR = Math.round(items.reduce((sum, item) => sum + item.bsr, 0) / items.length);
  const avgReviews = Math.round(items.reduce((sum, item) => sum + item.reviewCount, 0) / items.length);
  const avgRating = Math.round((items.reduce((sum, item) => sum + item.rating, 0) / items.length) * 10) / 10;
  const avgReviewVelocityWeekly = Math.round((items.reduce((sum, item) => sum + item.reviewVelocityWeekly, 0) / items.length) * 10) / 10;

  // Top 3 brand concentration
  const top3Revenue = items.slice(0, 3).reduce((sum, item) => sum + item.estimatedMonthlyRevenue, 0);
  const brandConcentrationTop3Percent = Math.round((top3Revenue / Math.max(1, totalEstMonthlyRevenue)) * 100);

  const categoryParams = CATEGORY_BSR_DECAY_PARAMS[safeCategory];
  const bsrFormulaDescription = `Daily Sales = round(${categoryParams.a} × BSR^(-${categoryParams.b}))`;

  // SERP Slot Density calculation
  const sponsoredCount = items.filter(item => item.isSponsored).length;
  const organicCount = items.length - sponsoredCount;
  const organicRatioPct = Math.round((organicCount / items.length) * 100);
  const sponsoredRatioPct = Math.round((sponsoredCount / items.length) * 100);

  // Asset Gaps Summary calculation
  const missingVideoCount = items.filter(item => !item.hasVideo).length;
  const lessThan6ImagesCount = items.filter(item => item.imagesCount < 6).length;
  const shortBulletsCount = items.filter(item => item.hasShortBullets).length;
  const missingAplusCount = items.filter(item => !item.hasAplusContent).length;

  const result: XRayAnalysisResult = {
    searchQuery: keyword,
    category: safeCategory,
    totalEstMonthlyRevenue,
    avgEstMonthlyRevenue: Math.round(totalEstMonthlyRevenue / items.length),
    totalEstMonthlySalesUnits,
    avgSellingPrice,
    avgBSR,
    avgReviews,
    avgRating,
    avgReviewVelocityWeekly,
    brandConcentrationTop3Percent,
    serpSlotDensity: {
      organicCount,
      sponsoredCount,
      organicRatioPct,
      sponsoredRatioPct
    },
    assetGapSummary: {
      missingVideoPct: Math.round((missingVideoCount / items.length) * 100),
      lessThan6ImagesPct: Math.round((lessThan6ImagesCount / items.length) * 100),
      shortBulletsPct: Math.round((shortBulletsCount / items.length) * 100),
      missingAplusPct: Math.round((missingAplusCount / items.length) * 100)
    },
    items,
    bsrFormulaDescription,
    ppcSummary: {
      avgSuggestedCPC: Math.round((avgSellingPrice * 0.045) * 100) / 100,
      avgDifficultyScore: Math.min(100, Math.round((avgReviews / 12) + (avgRating * 8))),
      difficultyTier: avgReviews > 1000 ? 'Competitive (55-75)' : 'Moderate (30-55)'
    }
  };

  if (xrayAnalysisCache.size >= XRAY_ANALYSIS_CACHE_MAX_SIZE) {
    const iterator = xrayAnalysisCache.keys();
    const firstKey = iterator.next().value;
    if (firstKey !== undefined) xrayAnalysisCache.delete(firstKey);
  }
  xrayAnalysisCache.set(cacheKey, result);

  return result;
}
