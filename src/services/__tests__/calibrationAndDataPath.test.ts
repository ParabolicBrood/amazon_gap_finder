// src/services/__tests__/calibrationAndDataPath.test.ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { calibrationReportEngine } from '../calibrationReportEngine';
import { durableStorageRepository, safeLocalStorage } from '../durableStorageRepository';
import { estimateSearchVolumeAdvanced, setCategoryMarketplaceCalibration, resetCalibrationRegistry } from '../searchVolumeEstimator';
import { LicensedApiSERPProvider } from '../serpSnapshotEngine';

describe('Durable Calibration & Production Data Path Test Suite', () => {
  beforeEach(() => {
    resetCalibrationRegistry();
    safeLocalStorage().clear();
  });


  it('1. Prioritizes user-authorized imports over provider data and heuristic fallbacks', () => {
    // User-authorized import (Stream 1)
    const userImportRes = estimateSearchVolumeAdvanced({
      keyword: 'cold brew maker',
      importedVolume: 45000,
      providerVolume: 38000,
      marketplace: 'US'
    });

    expect(userImportRes.sourceStream).toBe('direct-observed');
    expect(userImportRes.likelyEstimate).toBe(45000);
    expect(userImportRes.provenance.isObserved).toBe(true);
    expect(userImportRes.confidenceTier).toBe('High');

    // Licensed provider data (Stream 2 - when no user import)
    const providerRes = estimateSearchVolumeAdvanced({
      keyword: 'cold brew maker',
      providerVolume: 38000,
      providerName: 'Helium 10 API',
      marketplace: 'US'
    });

    expect(providerRes.sourceStream).toBe('provider-derived');
    expect(providerRes.likelyEstimate).toBe(38000);
    expect(providerRes.provenance.sourceName).toBe('Helium 10 API');

    // Heuristic fallback (Stream 5 - when no import and no provider)
    const fallbackRes = estimateSearchVolumeAdvanced({
      keyword: 'custom stainless cold brew steep basket',
      marketplace: 'US',
      category: 'Home & Kitchen'
    });

    expect(fallbackRes.sourceStream).toBe('heuristic-fallback');
    expect(fallbackRes.provenance.isObserved).toBe(false);
    expect(fallbackRes.evidenceExplanation).toContain('transparent modeled heuristic');
  });

  it('2. Records search volume observations and calibration outcomes in durable storage', async () => {
    const obsResult = await calibrationReportEngine.recordObservationAndCalibration(
      {
        keyword: 'organic matcha whisk',
        marketplace: 'US',
        category: 'Home & Kitchen',
        sourceType: 'user-import',
        sourceName: 'User CSV Import',
        sourceTimestamp: Date.now(),
        isObserved: true,
        modelInputs: { keyword: 'organic matcha whisk', marketplace: 'US', category: 'Home & Kitchen' },
        modelVersion: 'v3.0.0-transparent',
        lowEstimate: 12000,
        likelyEstimate: 15000,
        highEstimate: 20000,
        confidenceScore: 90,
        confidenceTier: 'High'
      },
      16500 // Actual observed volume from Seller Central report
    );

    expect(obsResult.obsId).toBeDefined();
    expect(obsResult.outcome).toBeDefined();
    expect(obsResult.outcome?.covered).toBe(true); // 16500 is between 12000 and 20000
    expect(obsResult.outcome?.errorAmount).toBe(1500); // 16500 - 15000
    expect(obsResult.outcome?.calibrationMultiplier).toBeCloseTo(1.10, 2); // 16500 / 15000

    // Verify persisted in durable storage
    const outcomes = await durableStorageRepository.getCalibrationOutcomes({ marketplace: 'US', category: 'Home & Kitchen' });
    expect(outcomes.length).toBeGreaterThanOrEqual(1);
    expect(outcomes[0].keyword).toBe('organic matcha whisk');
  });

  it('3. Generates comprehensive calibration report with interval coverage, MAPE, MAE, RMSE', async () => {
    // Record multiple observations across categories
    await calibrationReportEngine.recordObservationAndCalibration(
      {
        keyword: 'french press filter screen',
        marketplace: 'US',
        category: 'Home & Kitchen',
        sourceType: 'user-import',
        sourceName: 'User CSV Import',
        sourceTimestamp: Date.now(),
        isObserved: true,
        modelInputs: {},
        modelVersion: 'v3.0.0-transparent',
        lowEstimate: 8000,
        likelyEstimate: 10000,
        highEstimate: 14000,
        confidenceScore: 85,
        confidenceTier: 'High'
      },
      9500 // Actual volume
    );

    await calibrationReportEngine.recordObservationAndCalibration(
      {
        keyword: 'whey isolate chocolate',
        marketplace: 'US',
        category: 'Health & Supplements',
        sourceType: 'user-import',
        sourceName: 'User CSV Import',
        sourceTimestamp: Date.now(),
        isObserved: true,
        modelInputs: {},
        modelVersion: 'v3.0.0-transparent',
        lowEstimate: 20000,
        likelyEstimate: 30000,
        highEstimate: 45000,
        confidenceScore: 80,
        confidenceTier: 'High'
      },
      32000 // Actual volume
    );

    const report = await calibrationReportEngine.generateCalibrationReport();

    expect(report.totalObservationsAnalyzed).toBeGreaterThanOrEqual(2);
    expect(report.overallIntervalCoveragePercent).toBeGreaterThan(0);
    expect(report.overallMape).toBeGreaterThanOrEqual(0);
    expect(report.overallMae).toBeGreaterThanOrEqual(0);
    expect(report.overallRmse).toBeGreaterThanOrEqual(0);
    expect(report.metricsByMarketplaceCategory.length).toBeGreaterThanOrEqual(2);

    const homeKitchenMetrics = report.metricsByMarketplaceCategory.find(m => m.category === 'Home & Kitchen');
    expect(homeKitchenMetrics).toBeDefined();
    expect(homeKitchenMetrics?.sampleCount).toBeGreaterThanOrEqual(1);
    expect(homeKitchenMetrics?.intervalCoveragePercent).toBe(100);
  });

  it('4. Removes fake licensed provider behavior and rejects unconfigured client queries gracefully', async () => {
    const licensedProvider = new LicensedApiSERPProvider('Rainforest SERP API');

    // Without a server endpoint or when server returns unconfigured, it must throw an explicit error rather than returning fake ASINs
    await expect(licensedProvider.fetchSnapshot('ergonomic desk mat', 'US', 'Office Products')).rejects.toThrow(
      /Licensed SERP API provider unavailable/
    );
  });
});
