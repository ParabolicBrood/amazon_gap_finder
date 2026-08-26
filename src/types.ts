export type GapType = 
  | 'Feature Gap' 
  | 'Audience Gap' 
  | 'Price Gap' 
  | 'Listing Quality Gap';

export type CompetitionLevel = 
  | 'Very Low' 
  | 'Low' 
  | 'Moderate' 
  | 'High';

export interface UnitEconomics {
  sellingPrice: number;
  cogsFOB: number;
  shippingDDP: number;
  fbaReferralFee: number;
  fbaFulfillmentFee: number;
  estimatedPpcCostPerSale: number;
  netProfitPerUnit: number;
  netProfitMargin: number;
  roiPercentage: number;
  fbaSizeTier: string;
  packageWeightLbs: number;
}

export interface ReviewFlaw {
  flaw: string;
  percentageOfComplaints: number;
  solutionBlueprint: string;
}

export interface SourcingSpec {
  targetFobPrice: string;
  suggestedMoq: number;
  primaryMaterials: string[];
  leadTimeDays: number;
  supplierSearchKeywords: string[];
  qualityChecklist: string[];
}

export interface KeywordItem {
  keyword: string;
  searchVolume: number;
  cpcBid: number;
  competitionRating: string;
}

export interface LaunchStrategy {
  optimizedTitle: string;
  bulletPoints: string[];
  differentiationAngle: string;
  initialReviewTarget: number;
}

export interface NicheOpportunity {
  id: string;
  title: string;
  category: string;
  subCategory: string;
  opportunityScore: number; // 0 - 100
  gapType: GapType;
  summary: string;
  monthlySearchVolume: number;
  searchTrendPercentage: number;
  avgMonthlyRevenue: number;
  avgSellingPrice: number;
  avgReviewsTop10: number;
  avgRatingTop10: number;
  brandDominancePercent: number; // % of sales by top 3 brands
  competitionLevel: CompetitionLevel;
  unitEconomics: UnitEconomics;
  reviewFlaws: ReviewFlaw[];
  sourcingSpecs: SourcingSpec;
  topKeywords: KeywordItem[];
  launchStrategy: LaunchStrategy;
  isBookmarked?: boolean;
  notes?: string;
  customCalculations?: {
    customPrice?: number;
    customCogs?: number;
    customShipping?: number;
    customPpc?: number;
  };
}

export interface CompetitorWeakness {
  area: string;
  evidence: string;
  exploitStrategy: string;
}

export interface CompetitorAudit {
  targetProduct: string;
  estimatedMonthlySales: number;
  vulnerabilityScore: number;
  weaknesses: CompetitorWeakness[];
  listingGaps: string[];
  recommendedBundlingOrImprovement: string;
  targetPriceToDisrupt: number;
  estimatedBreakEvenPpc: number;
  unfairAdvantageAngles: string[];
}

export * from './types/xray.types';

export interface FilterState {
  category: string;
  gapType: string;
  competitionLevel: string;
  minMargin: number;
  minSearchVolume: number;
  minPrice: number;
  maxPrice: number;
  maxReviews: number;
  minEstRevenue?: number;
  launchDifficultyTier?: string;
  minNotTitlePercent?: number;
  searchQuery: string;
  sortBy: 'score' | 'margin' | 'volume' | 'competition' | 'revenue' | 'velocity';
  quickWinsOnly?: boolean;
}

export type ActiveTab = 'relevancy-gap' | 'autopilot-hunter' | 'xray-ppc' | 'explorer' | 'auditor' | 'calculator' | 'watchlist' | 'settings';

export type WebhookPlatform = 'discord' | 'slack' | 'zapier' | 'make' | 'custom_http';

export interface WebhookEndpoint {
  id: string;
  name: string;
  url: string;
  platform: WebhookPlatform;
  enabled: boolean;
  events: {
    blueOceanGapFound: boolean;
    autoPilotPrimeGap: boolean;
    xrayHighRevenueOpportunity: boolean;
    stockoutRiskAlert: boolean;
  };
  minViabilityThreshold: number;
  minGapThreshold: number;
  minVolumeThreshold: number;
  secretHeader?: string;
  createdAt: number;
}

export interface WebhookDispatchLog {
  id: string;
  endpointId: string;
  endpointName: string;
  platform: WebhookPlatform;
  event: string;
  timestamp: number;
  statusCode: number;
  status: 'success' | 'failed' | 'simulated';
  latencyMs: number;
  requestPayload: any;
  responseBody?: string;
  errorMessage?: string;
}

export interface AppIntegrationsConfig {
  keepaApiKey: string;
  keepaConnected: boolean;
  spApiLwaClientId: string;
  spApiConnected: boolean;
  helium10Token: string;
  helium10Connected: boolean;
  enableLiveProxy: boolean;
  proxyEndpoint: string;
  soundAlertsEnabled: boolean;
  desktopNotificationsEnabled: boolean;
  defaultMarketplace: string;
  seaFreightRatePerKg: number;
  airExpressRatePerKg: number;
  defaultTargetRoiPercent: number;
  defaultTargetMarginPercent: number;
  defaultSafetyStockDays: number;
  defaultSupplierLeadTimeDays: number;
}

export interface SampleProductTitle {
  title: string;
  containsKeyword: boolean;
  price: number;
  rating: number;
  reviewCount: number;
  sponsored?: boolean;
}

export interface BlueOceanKeywordResult {
  id: string;
  keyword: string;
  viabilityScore: number; // 0 - 100
  estimatedMonthlySearches: number;
  estimatedSearchFrequencyRank: number; // Helium 10 / ABA Search Frequency Rank (e.g., #1 to #1,000,000+)
  notInTitlePercent: number; // Relevancy Gap % (0 - 100)
  avgPrice: number;
  priceCategory: 'Ideal Margin ($25-$85)' | 'Suitable ($15-$25)' | 'Low Margin Risk (<$15)';
  isEvergreen: boolean;
  evergreenStatus: 'Evergreen' | 'Seasonal';
  opportunityLevel: 'Prime Gap' | 'Strong Opportunity' | 'Moderate Opportunity' | 'Low / Saturated';
  status: '🎯 GAP FOUND' | '🔥 STRONG OPPORTUNITY' | '⚡ MODERATE' | '⚠️ SATURATED' | '❌ LOW DEMAND';
  depth: number; // 0: Seed, 1: Autocomplete 1, 2: Recursive
  parentKeyword?: string;
  category?: string;
  details: string;
  analyzedProductsCount: number;
  productsWithoutKeywordCount: number;
  coreNoun: string;
  autocompleteRank?: number;
  sampleTitles: SampleProductTitle[];
  timestamp: number;
  searchVolumeEvidence?: {
    confidence: 'Verified High' | 'Verified Medium' | 'Estimated Long-Tail' | 'Low / Unindexed' | 'Invalid / Nonsense';
    basis: string;
    linguisticValidity: number;
    hasLiveSuggestEvidence: boolean;
    intentType: string;
    estimatedSFR: number;
    sfrTier: string;
    top3ClickShareEst: number; // Estimated % of clicks captured by top 3 ASINs (ABA standard)
  };
}

export interface BlueOceanEngineConfig {
  maxDepth: number; // 0, 1, 2
  timerLimitSeconds: number;
  maxKeywords: number;
  minGapThreshold: number; // default 70
  targetPriceMin: number; // default 15
  targetPriceMax: number; // default 85
  useProxy: boolean;
  marketplace: string;
}

export interface AutoPilotCategoryOption {
  name: string;
  alias: string;
  iconName: string;
  description: string;
  sampleRoots: string[];
}

export interface AutoPilotConfig {
  marketplace: string; // US, UK, DE, CA
  category: string;
  categoryAlias: string;
  durationMinutes: number; // 1, 3, 5, 10, 15, 30, or -1 (infinite)
  probeIntervalMs: number; // 1000 - 4000
  explorationStrategy: 'category-roots' | 'alphabet-matrix' | 'modifier-expansion' | 'high-margin-probe' | 'random-hybrid';
  minGapPercent: number; // e.g. 70
  minSearchVolume: number; // e.g. 1000
  targetPriceMin: number; // e.g. 15
  targetPriceMax: number; // e.g. 85
  soundAlerts: boolean;
  autoSaveGaps: boolean;
  stopAfterGapsFound: number; // -1 for unlimited
  customSeedPrefixes: string[];
}

export interface AutoPilotLogEntry {
  id: string;
  timestamp: number;
  type: 'probe' | 'autocomplete' | 'evaluation' | 'gap_found' | 'info' | 'alert' | 'system';
  message: string;
  keyword?: string;
  category?: string;
  gapPercent?: number;
  volume?: number;
  isGap?: boolean;
}

export interface AutoPilotSessionStats {
  probesSent: number;
  suggestionsDiscovered: number;
  keywordsAudited: number;
  gapsFound: number;
  primeGapsFound: number;
  averageGapPercent: number;
  highestViabilityFound: number;
  startTime: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  status: 'idle' | 'running' | 'paused' | 'completed' | 'stopped';
}
