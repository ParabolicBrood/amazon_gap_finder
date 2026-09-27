export type GapType = 
  | 'Feature Gap' 
  | 'Audience Gap' 
  | 'Price Gap' 
  | 'Listing Quality Gap'
  | 'Formula & Format Innovation Gap'
  | 'Material & Build Quality Gap';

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
  provenance?: string;
  source?: string;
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

export type ActiveTab = 'relevancy-gap' | 'autopilot-hunter' | 'xray-ppc' | 'revenue-funnel' | 'validation-workflow' | 'explorer' | 'auditor' | 'calculator' | 'watchlist' | 'monitoring-alerts' | 'settings';

export type MonitorTargetType = 'keyword' | 'asin' | 'opportunity';
export type RefreshSchedule = 'hourly' | 'daily' | 'weekly' | 'manual';
export type DataSource = 'Keepa API' | 'SP-API' | 'Amazon Live SERP Snapshot' | 'Helium 10' | 'Simulated Live Feed';

export interface MonitorThresholds {
  priceChangePercent: number; // e.g., 5 (%)
  reviewVelocityDelta: number; // e.g., 5 new reviews/day
  ratingDrop: number; // e.g., 0.3 stars
  sponsoredDensityMax: number; // e.g., 40 (%)
  titleGapMin: number; // e.g., 50 (%)
  minConfidence: number; // e.g., 70 (%)
  alertOnStockout: boolean;
  alertOnNewTopBrand: boolean;
}

export interface ProductMonitorConfig {
  id: string;
  name: string;
  targetType: MonitorTargetType;
  targetValue: string; // keyword, ASIN, or opportunity ID
  marketplace: string;
  dataSource: DataSource;
  refreshSchedule: RefreshSchedule;
  thresholds: MonitorThresholds;
  enabled: boolean;
  lastCheckedTimestamp?: number;
  lastState?: {
    price?: number;
    rating?: number;
    reviewCount?: number;
    topBrand?: string;
    sponsoredDensity?: number;
    titleGapPercent?: number;
    confidence?: number;
    isStockout?: boolean;
  };
  createdAt: number;
  updatedAt: number;
}

export interface MonitorAlertEvent {
  id: string;
  monitorId: string;
  monitorName: string;
  targetValue: string;
  alertType: 'PRICE_CHANGE' | 'REVIEW_VELOCITY' | 'RATING_DROP' | 'NEW_TOP_BRAND' | 'SPONSORED_DENSITY' | 'TITLE_GAP_SHIFT' | 'CONFIDENCE_DROP' | 'STOCKOUT_AVAILABILITY';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  evidenceSource: string;
  confidencePercent: number;
  dataFreshnessTimestamp: number;
  previousValue: unknown;
  currentValue: unknown;
  status: 'active' | 'acknowledged' | 'resolved' | 'dismissed';
  createdAt: number;
  webhookDispatched: boolean;
  emailSent: boolean;
}

export interface EmailAlertConfig {
  enabled: boolean;
  recipientEmail: string;
  smtpProvider: 'none' | 'sendgrid' | 'ses' | 'smtp';
  minSeverity: 'info' | 'warning' | 'critical';
  lastDispatchedAt?: number;
}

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
  requestPayload: unknown;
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
  boughtPastMonth?: number;
  isMockFallback?: boolean;
}

import { SearchVolumeEstimate } from './services/searchVolumeEstimator';

export interface BlueOceanKeywordResult {
  id: string;
  keyword: string;
  searchVolumeEstimate?: SearchVolumeEstimate;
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
  dataSourceBadge?: '[LIVE SERP VERIFIED]' | '[AUTOCOMPLETE SUGGESTION]';
  isLiveSerpVerified?: boolean;
  isMockFallback?: boolean;
  substituteSpillover?: boolean;
  directMonthlySales?: number;
  substituteMonthlySales?: number;
  scorecard?: import('./services/viabilityScorecardEngine').ViabilityScorecardResult;
  regulatoryGate?: import('./services/dataSanitizer').RegulatoryGateResult;
  productionBlueprint?: {
    defectSummary: string;
    physicalPivot: string;
    landedEconomics: {
      retailAsp: number;
      landedCogs: number;
      fbaFee: number;
      referralFee: number;
      netMarginPct: number;
    };
    alibabaRfqScript: string;
    backendSearchTerms: string[];
    fourthEntrantBaselineUnits?: number;
    nichePatternType?: 'Ghost Town' | 'Garbage Monopoly' | 'Path B Opportunity';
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
  seedLeads?: string[];
  strictSeedFiltering?: boolean;
  purgeBigBrands?: boolean;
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

export type WorkspaceRole = 'owner' | 'admin' | 'editor' | 'viewer';

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceMembership {
  id: string;
  workspaceId: string;
  userId: string;
  email: string;
  role: WorkspaceRole;
  joinedAt: number;
}

export interface WorkspaceComment {
  id: string;
  workspaceId: string;
  targetId: string;
  targetType: 'niche' | 'monitor' | 'validation';
  authorId: string;
  authorName: string;
  content: string;
  mentions?: string[];
  assignedToUserId?: string;
  createdAt: number;
}

export interface AuditTrailEvent {
  id: string;
  nicheId: string;
  workspaceId: string;
  userId: string;
  userEmail: string;
  action: 'SCORE_CHANGE' | 'ASSUMPTION_CHANGE' | 'IMPORT' | 'VALIDATION_STATUS_CHANGE' | 'LAUNCH_DECISION' | 'REJECT_DECISION';
  details: string;
  previousValue?: unknown;
  newValue?: unknown;
  timestamp: number;
}

export interface AuditLogEvent {
  id: string;
  workspaceId: string;
  userId: string;
  userEmail: string;
  action: 'SCORE_CHANGE' | 'ASSUMPTION_CHANGE' | 'IMPORT' | 'VALIDATION_STATUS_CHANGE' | 'LAUNCH_DECISION' | 'REJECT_DECISION';
  details: string;
  previousValue?: unknown;
  newValue?: unknown;
  timestamp: number;
}

export interface AuditTrailEvent {
  id: string;
  nicheId: string;
  workspaceId: string;
  userId: string;
  userEmail: string;
  action: 'SCORE_CHANGE' | 'ASSUMPTION_CHANGE' | 'IMPORT' | 'VALIDATION_STATUS_CHANGE' | 'LAUNCH_DECISION' | 'REJECT_DECISION';
  details: string;
  previousValue?: unknown;
  newValue?: unknown;
  timestamp: number;
}

export interface ListingOptimizerParams {
  productTitle?: string;
  coreKeyword?: string;
  category?: string;
  gapKeywords?: string[];
  competitorWeaknesses?: string[];
  materials?: string[];
  keyword?: string;
  price?: number;
}

declare global {
  interface Window {
    requestIdleCallback(
      callback: (deadline: { readonly didTimeout: boolean; timeRemaining: () => number }) => void,
      options?: { timeout?: number }
    ): number;
    cancelIdleCallback(handle: number): void;
  }
}

export interface ReviewMinerParams {
  productTitle?: string;
  coreKeyword?: string;
  category?: string;
  keyword?: string;
  targetProductOrAsin?: string;
  materials?: string[];
}

export interface AlibabaRfqParams {
  productTitle?: string;
  category?: string;
  targetFobPrice?: number;
  retailPrice?: number;
  materials?: string[];
  keyword?: string;
  price?: number;
}
