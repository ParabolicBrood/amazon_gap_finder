// src/services/provenanceEngine.ts
// Provenance management, migration, uncertainty calculation, and validation engine

import {
  DataSourceClassification,
  ConfidenceTier,
  MetricProvenance,
  EstimateUncertainty,
  ProvenancedMetric,
  DateRange
} from "../types/provenance.types";

/**
 * Creates a standard MetricProvenance record.
 */
export function normalizeSourceClassification(input: string): DataSourceClassification {
  if (!input) return 'modeled-heuristic';
  const norm = input.trim().toLowerCase();
  if (norm === 'demo-fixture' || norm === 'demo fixture') return 'demo-fixture';
  if (norm === 'modeled-heuristic' || norm === 'modeled heuristic' || norm === 'heuristic') return 'modeled-heuristic';
  if (norm === 'user-imported' || norm === 'user imported' || norm === 'imported') return 'user-imported';
  if (norm === 'first-party-account-data' || norm === 'first-party seller/account report' || norm === '1p') return 'first-party-account-data';
  if (norm === 'licensed-provider-data' || norm === 'licensed/provider data' || norm === 'provider') return 'licensed-provider-data';
  if (norm === 'manual-assumption' || norm === 'manual user assumption' || norm === 'manual') return 'manual-assumption';
  return 'modeled-heuristic';
}

export function createDefaultProvenance(
  classification: DataSourceClassification = 'modeled-heuristic',
  sourceName: string = 'Amazon Gap Finder Heuristic Engine v2.0',
  marketplace: string = 'US',
  category?: string,
  isObserved: boolean = false,
  observedDateRange?: DateRange,
  modelVersion?: string
): MetricProvenance {
  const now = Date.now();
  const normalizedClass = normalizeSourceClassification(classification);
  const isModeled = normalizedClass === 'modeled-heuristic' || normalizedClass === 'manual-assumption' || normalizedClass === 'demo-fixture';
  return {
    sourceName,
    classification: normalizedClass,
    observedDateRange,
    retrievedTimestamp: now,
    marketplace,
    category,
    modelVersion: modelVersion || (isModeled ? 'v2.0.0-decay' : undefined),
    freshnessExpiryDate: now + 30 * 24 * 60 * 60 * 1000, // 30 days default validity
    isObserved
  };
}

/**
 * Creates standard EstimateUncertainty around a central value.
 */
export function createDefaultUncertainty<T extends number>(
  likely: T,
  lowFactor: number = 0.85,
  highFactor: number = 1.15,
  confidenceScore: number = 80,
  explanation: string = "Derived via historical category baseline regression and BSR-to-sales decay modeling."
): EstimateUncertainty<T> {
  const low = Number((likely * lowFactor).toFixed(2)) as unknown as T;
  const high = Number((likely * highFactor).toFixed(2)) as unknown as T;

  let confidenceTier: ConfidenceTier = 'Medium';
  if (confidenceScore >= 80) confidenceTier = 'High';
  else if (confidenceScore < 50) confidenceTier = 'Low';

  return {
    lowEstimate: low,
    likelyEstimate: likely,
    highEstimate: high,
    confidenceScore: Math.max(0, Math.min(100, confidenceScore)),
    confidenceTier,
    explanation
  };
}

/**
 * Creates a complete ProvenancedMetric wrapper.
 */
export function createProvenancedMetric<T extends number>(
  value: T,
  classification: DataSourceClassification = 'modeled-heuristic',
  sourceName: string = 'Amazon Gap Finder Heuristic Engine v2.0',
  opts?: {
    marketplace?: string;
    category?: string;
    modelVersion?: string;
    isObserved?: boolean;
    observedDateRange?: DateRange;
    uncertaintyOpts?: {
      lowFactor?: number;
      highFactor?: number;
      confidence?: number;
      explanation?: string;
    };
  }
): ProvenancedMetric<T> {
  const normalizedClass = normalizeSourceClassification(classification);
  const isObserved = opts?.isObserved ?? (
    normalizedClass === 'user-imported' ||
    normalizedClass === 'first-party-account-data' ||
    normalizedClass === 'licensed-provider-data' ||
    classification === 'first-party seller/account report' ||
    classification === 'licensed/provider data' ||
    classification === 'live autocomplete signal'
  );
  const prov = createDefaultProvenance(
    normalizedClass,
    sourceName,
    opts?.marketplace || 'US',
    opts?.category,
    isObserved,
    opts?.observedDateRange,
    opts?.modelVersion
  );

  const uncOpts = opts?.uncertaintyOpts;
  const uncertainty = createDefaultUncertainty(
    value,
    uncOpts?.lowFactor ?? (isObserved ? 0.95 : 0.80),
    uncOpts?.highFactor ?? (isObserved ? 1.05 : 1.25),
    uncOpts?.confidence ?? (isObserved ? 92 : 78),
    uncOpts?.explanation || (isObserved ? "Directly observed from primary data source or live report." : "Inferred via statistical regression and category BSR decay modeling.")
  );

  return {
    value,
    provenance: prov,
    uncertainty
  };
}

/**
 * Validates a MetricProvenance object for structural and logical correctness.
 */
export function validateMetricProvenance(provenance: unknown): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!provenance || typeof provenance !== 'object') {
    return { isValid: false, errors: ["Provenance must be a non-null object."] };
  }

  const p = provenance as Partial<MetricProvenance>;
  if (!p.sourceName || typeof p.sourceName !== 'string') {
    errors.push("Missing or invalid sourceName.");
  }
  const validClassifications: DataSourceClassification[] = [
    'demo-fixture',
    'modeled-heuristic',
    'user-imported',
    'first-party-account-data',
    'licensed-provider-data',
    'manual-assumption',
    'first-party seller/account report',
    'licensed/provider data',
    'live autocomplete signal',
    'modeled heuristic',
    'manual user assumption'
  ];
  if (!p.classification || !validClassifications.includes(p.classification)) {
    errors.push("Missing or invalid DataSourceClassification.");
  }
  if (typeof p.retrievedTimestamp !== 'number' || isNaN(p.retrievedTimestamp)) {
    errors.push("Missing or invalid retrievedTimestamp (must be epoch ms number).");
  }
  if (!p.marketplace || typeof p.marketplace !== 'string') {
    errors.push("Missing or invalid marketplace string.");
  }
  if (typeof p.isObserved !== 'boolean') {
    errors.push("Missing or invalid boolean isObserved.");
  }

  return { isValid: errors.length === 0, errors };
}

/**
 * Validates an EstimateUncertainty object for logical correctness.
 */
export function validateEstimateUncertainty(uncertainty: unknown): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!uncertainty || typeof uncertainty !== 'object') {
    return { isValid: false, errors: ["EstimateUncertainty must be a non-null object."] };
  }

  const u = uncertainty as Partial<EstimateUncertainty>;
  if (typeof u.lowEstimate !== 'number' || isNaN(u.lowEstimate)) errors.push("Invalid lowEstimate.");
  if (typeof u.likelyEstimate !== 'number' || isNaN(u.likelyEstimate)) errors.push("Invalid likelyEstimate.");
  if (typeof u.highEstimate !== 'number' || isNaN(u.highEstimate)) errors.push("Invalid highEstimate.");
  if (typeof u.confidenceScore !== 'number' || u.confidenceScore < 0 || u.confidenceScore > 100) {
    errors.push("confidenceScore must be between 0 and 100.");
  }
  const validTiers: ConfidenceTier[] = ['High', 'Medium', 'Low'];
  if (!u.confidenceTier || !validTiers.includes(u.confidenceTier)) {
    errors.push("Invalid confidenceTier.");
  }
  if (!u.explanation || typeof u.explanation !== 'string') {
    errors.push("Missing explanation string.");
  }

  if (u.lowEstimate !== undefined && u.likelyEstimate !== undefined && u.lowEstimate > u.likelyEstimate) {
    errors.push("lowEstimate cannot exceed likelyEstimate.");
  }
  if (u.highEstimate !== undefined && u.likelyEstimate !== undefined && u.highEstimate < u.likelyEstimate) {
    errors.push("highEstimate cannot be less than likelyEstimate.");
  }

  return { isValid: errors.length === 0, errors };
}

/**
 * Backward-compatible migration helper for legacy niche opportunities or saved records.
 * Ensures provenance metadata is attached without overwriting existing data.
 */
export function migrateLegacyNiche<T extends { monthlySearchVolume?: number; avgMonthlyRevenue?: number; avgSellingPrice?: number; avgReviewsTop10?: number; unitEconomics?: { netProfitMargin?: number }; provenanceMeta?: any }>(
  niche: T
): T & { provenanceMeta: { searchVolume: ProvenancedMetric<number>; revenue: ProvenancedMetric<number>; price: ProvenancedMetric<number>; reviews: ProvenancedMetric<number>; margin: ProvenancedMetric<number> } } {
  if (!niche) return niche as any;

  const searchVol = niche.monthlySearchVolume ?? 25000;
  const revenue = niche.avgMonthlyRevenue ?? 35000;
  const price = niche.avgSellingPrice ?? 24.99;
  const reviews = niche.avgReviewsTop10 ?? 120;
  const margin = niche.unitEconomics?.netProfitMargin ?? 40;

  const provenanceMeta = niche.provenanceMeta || {
    searchVolume: createProvenancedMetric(searchVol, 'demo-fixture', 'Amazon Gap Finder Demo Seed', {
      uncertaintyOpts: { lowFactor: 0.75, highFactor: 1.30, confidence: 75, explanation: "Demo fixture seed value for initial evaluation." }
    }),
    revenue: createProvenancedMetric(revenue, 'demo-fixture', 'Amazon Gap Finder Demo Seed', {
      uncertaintyOpts: { lowFactor: 0.70, highFactor: 1.40, confidence: 72, explanation: "Demo fixture seed revenue estimation." }
    }),
    price: createProvenancedMetric(price, 'demo-fixture', 'Amazon Gap Finder Demo Seed', {
      isObserved: false,
      uncertaintyOpts: { lowFactor: 0.95, highFactor: 1.05, confidence: 95, explanation: "Demo fixture price benchmark." }
    }),
    reviews: createProvenancedMetric(reviews, 'demo-fixture', 'Amazon Gap Finder Demo Seed', {
      isObserved: false,
      uncertaintyOpts: { lowFactor: 0.98, highFactor: 1.02, confidence: 96, explanation: "Demo fixture review aggregate." }
    }),
    margin: createProvenancedMetric(margin, 'manual-assumption', 'Default FBA Unit Economics Calculator', {
      uncertaintyOpts: { lowFactor: 0.85, highFactor: 1.15, confidence: 80, explanation: "Modeled based on 20% FOB COGS, standard referral and fulfillment fees." }
    })
  };

  return {
    ...niche,
    provenanceMeta
  };
}

export function getEvidenceCategoryLabel(source: string, isObserved?: boolean): { label: string; badgeColor: string } {
  const norm = normalizeSourceClassification(source);
  if (isObserved && norm !== 'demo-fixture') {
    return { label: 'Observed', badgeColor: 'bg-emerald-100 text-emerald-950 border-emerald-400' };
  }
  switch (norm) {
    case 'user-imported':
      return { label: 'Imported', badgeColor: 'bg-indigo-100 text-indigo-950 border-indigo-400' };
    case 'first-party-account-data':
      return { label: 'Observed', badgeColor: 'bg-emerald-100 text-emerald-950 border-emerald-400' };
    case 'licensed-provider-data':
      return { label: 'Provider Data', badgeColor: 'bg-teal-100 text-teal-950 border-teal-400' };
    case 'demo-fixture':
      return { label: 'Demo Fixture', badgeColor: 'bg-slate-100 text-slate-800 border-slate-300' };
    case 'modeled-heuristic':
    case 'manual-assumption':
    default:
      return { label: 'Modeled', badgeColor: 'bg-amber-100 text-amber-950 border-amber-400' };
  }
}

export function getSourceDisplayLabel(classification: DataSourceClassification | string): string {
  const norm = normalizeSourceClassification(classification);
  switch (norm) {
    case 'demo-fixture':
      return 'Demo fixture — not live marketplace data';
    case 'modeled-heuristic':
      return 'Modeled estimate';
    case 'user-imported':
      return 'User Imported Data';
    case 'first-party-account-data':
      return 'First-Party Seller Central Report';
    case 'licensed-provider-data':
      return 'Licensed Provider API Data';
    case 'manual-assumption':
      return 'Manual Assumption';
    default:
      return 'Modeled estimate';
  }
}

export function checkProhibitedAuthorityClaims(text: string, isObserved: boolean): { isViolation: boolean; forbiddenTerm?: string } {
  if (isObserved) {
    return { isViolation: false };
  }
  const lower = text.toLowerCase();
  const prohibitedTerms = [
    'verified amazon data',
    'live amazon data',
    'official amazon data',
    'real-time marketplace data',
    'verified data',
    'observed real-time'
  ];

  for (const term of prohibitedTerms) {
    if (lower.includes(term)) {
      return { isViolation: true, forbiddenTerm: term };
    }
  }

  return { isViolation: false };
}
