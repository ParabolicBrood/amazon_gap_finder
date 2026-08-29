// src/types/provenance.types.ts
// Durable Estimation & Evidence Provenance Data Model for Amazon FBA Intelligence Suite

export type DataSourceClassification =
  | 'demo-fixture'
  | 'modeled-heuristic'
  | 'user-imported'
  | 'first-party-account-data'
  | 'licensed-provider-data'
  | 'manual-assumption'
  | 'first-party seller/account report'
  | 'licensed/provider data'
  | 'live autocomplete signal'
  | 'live serp sales velocity'
  | 'bsr logarithmic power-law'
  | 'modeled heuristic'
  | 'manual user assumption'
  | 'unindexed low tail';

export type ConfidenceTier = 'High' | 'Medium' | 'Low';

export interface DateRange {
  startDate: string; // YYYY-MM-DD or ISO string
  endDate: string;   // YYYY-MM-DD or ISO string
}

export interface MetricProvenance {
  sourceName: string;
  classification: DataSourceClassification;
  observedDateRange?: DateRange;
  retrievedTimestamp: number; // Epoch timestamp in ms
  marketplace: string;        // e.g. "US", "UK", "DE", "JP"
  category?: string;          // Department where applicable (e.g. "Home & Kitchen")
  modelVersion?: string;      // e.g. "v2.4.0-decay-model"
  freshnessExpiryDate?: number; // Epoch timestamp in ms when data expires
  isObserved: boolean;        // true = observed directly; false = inferred/modeled or manual assumption
}

export interface EstimateUncertainty<T = number> {
  lowEstimate: T;
  likelyEstimate: T;
  highEstimate: T;
  confidenceScore: number;    // 0 to 100
  confidenceTier: ConfidenceTier;
  explanation: string;
}

export interface ProvenancedMetric<T = number> {
  value: T;
  provenance: MetricProvenance;
  uncertainty?: EstimateUncertainty<T>;
}

export interface ProvenanceMetadataContainer {
  searchVolumeProvenance?: ProvenancedMetric<number>;
  revenueProvenance?: ProvenancedMetric<number>;
  priceProvenance?: ProvenancedMetric<number>;
  reviewsProvenance?: ProvenancedMetric<number>;
  marginProvenance?: ProvenancedMetric<number>;
}
