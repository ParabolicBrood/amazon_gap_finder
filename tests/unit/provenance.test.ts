// tests/unit/provenance.test.ts
import { describe, it, expect } from "vitest";
import {
  createDefaultProvenance,
  createDefaultUncertainty,
  createProvenancedMetric,
  validateMetricProvenance,
  validateEstimateUncertainty,
  migrateLegacyNiche,
  checkProhibitedAuthorityClaims,
  getSourceDisplayLabel
} from "../../src/services/provenanceEngine";
import { DataSourceClassification } from "../../src/types/provenance.types";

describe("Estimation & Evidence Provenance Data Model", () => {
  it("supports all required source classifications", () => {
    const classifications: DataSourceClassification[] = [
      'demo-fixture',
      'modeled-heuristic',
      'user-imported',
      'first-party-account-data',
      'licensed-provider-data',
      'manual-assumption'
    ];

    classifications.forEach(classification => {
      const prov = createDefaultProvenance(classification, "Test Source", "US", "Home & Kitchen", classification === 'user-imported');
      expect(prov.classification).toBe(classification);
      expect(typeof prov.sourceName).toBe("string");
      expect(typeof prov.retrievedTimestamp).toBe("number");
      expect(prov.marketplace).toBe("US");
      expect(prov.category).toBe("Home & Kitchen");
      if (classification === 'user-imported') {
        expect(prov.isObserved).toBe(true);
      }
    });
  });

  it("handles per-metric provenance fields and observed vs inferred distinction", () => {
    const observedMetric = createProvenancedMetric(45000, 'licensed-provider-data', 'Helium 10 Cerebro', {
      marketplace: 'US',
      category: 'Coffee & Espresso',
      observedDateRange: { startDate: '2026-01-01', endDate: '2026-06-30' },
      isObserved: true
    });

    expect(observedMetric.value).toBe(45000);
    expect(observedMetric.provenance.isObserved).toBe(true);
    expect(observedMetric.provenance.sourceName).toBe("Helium 10 Cerebro");
    expect(observedMetric.provenance.observedDateRange?.startDate).toBe("2026-01-01");

    const modeledMetric = createProvenancedMetric(12000, 'modeled-heuristic', 'BSR Decay Model v2', {
      isObserved: false
    });
    expect(modeledMetric.provenance.isObserved).toBe(false);
    expect(modeledMetric.provenance.modelVersion).toBe("v2.0.0-decay");
  });

  it("calculates estimate uncertainty correctly with confidence tiers", () => {
    const uncertainty = createDefaultUncertainty(100, 0.8, 1.2, 85, "Test explanation");
    expect(uncertainty.likelyEstimate).toBe(100);
    expect(uncertainty.lowEstimate).toBe(80);
    expect(uncertainty.highEstimate).toBe(120);
    expect(uncertainty.confidenceScore).toBe(85);
    expect(uncertainty.confidenceTier).toBe("High");
    expect(uncertainty.explanation).toBe("Test explanation");

    const lowConf = createDefaultUncertainty(50, 0.5, 1.5, 40, "Uncertain heuristic");
    expect(lowConf.confidenceTier).toBe("Low");

    const medConf = createDefaultUncertainty(50, 0.8, 1.2, 65, "Moderate confidence");
    expect(medConf.confidenceTier).toBe("Medium");
  });

  it("validates metric provenance and catches invalid structures", () => {
    const validProv = createDefaultProvenance('user-imported', 'Custom CSV');
    const res1 = validateMetricProvenance(validProv);
    expect(res1.isValid).toBe(true);
    expect(res1.errors.length).toBe(0);

    const invalidProv = { sourceName: "", classification: "unknown-source", retrievedTimestamp: "not-a-number", marketplace: "", isObserved: "yes" };
    const res2 = validateMetricProvenance(invalidProv);
    expect(res2.isValid).toBe(false);
    expect(res2.errors.length).toBeGreaterThan(0);
  });

  it("validates estimate uncertainty and catches logical/type errors", () => {
    const validUnc = createDefaultUncertainty(100);
    const res1 = validateEstimateUncertainty(validUnc);
    expect(res1.isValid).toBe(true);

    const invalidUnc = { lowEstimate: 120, likelyEstimate: 100, highEstimate: 90, confidenceScore: 120, confidenceTier: "SuperHigh", explanation: 123 };
    const res2 = validateEstimateUncertainty(invalidUnc);
    expect(res2.isValid).toBe(false);
    expect(res2.errors.length).toBeGreaterThan(0);
  });

  it("migrates legacy local niches or seed records seamlessly with backward compatibility", () => {
    const legacyNiche = {
      id: "niche-old-1",
      title: "Old Coffee Grinder Stand",
      monthlySearchVolume: 15000,
      avgMonthlyRevenue: 28000,
      avgSellingPrice: 34.99,
      avgReviewsTop10: 95,
      unitEconomics: { netProfitMargin: 45.0 }
    };

    const migrated = migrateLegacyNiche(legacyNiche);
    expect(migrated.id).toBe("niche-old-1");
    expect(migrated.provenanceMeta).toBeDefined();
    expect(migrated.provenanceMeta.searchVolume).toBeDefined();
    expect(migrated.provenanceMeta.searchVolume.value).toBe(15000);
    expect(migrated.provenanceMeta.price.value).toBe(34.99);
    expect(migrated.provenanceMeta.price.provenance.classification).toBe("demo-fixture");
  });

  it("enforces prohibition of false authority claims on unverified data", () => {
    const forbiddenText = "Verified Amazon Data shows 40% margin";
    const check1 = checkProhibitedAuthorityClaims(forbiddenText, false);
    expect(check1.isViolation).toBe(true);
    expect(check1.forbiddenTerm).toBe("verified amazon data");

    const safeText = "Modeled estimate based on BSR decay model";
    const check2 = checkProhibitedAuthorityClaims(safeText, false);
    expect(check2.isViolation).toBe(false);
  });

  it("provides truthful human-readable display labels for demo and modeled data", () => {
    expect(getSourceDisplayLabel("demo-fixture")).toBe("Demo fixture — not live marketplace data");
    expect(getSourceDisplayLabel("modeled-heuristic")).toBe("Modeled estimate");
    expect(getSourceDisplayLabel("user-imported")).toBe("User Imported Data");
  });
});
