// src/services/__tests__/searchVolumeEstimator.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { 
  estimateSearchVolumeAdvanced, 
  setCategoryMarketplaceCalibration, 
  resetCalibrationRegistry,
  sfrToMonthlySearchVolume,
  monthlySearchVolumeToSFR,
  calculateVolumeConfidenceBounds,
  SEARCH_VOLUME_MODEL_VERSION 
} from '../searchVolumeEstimator';

describe('SearchVolumeEstimator (v3.0.0-transparent)', () => {
  beforeEach(() => {
    resetCalibrationRegistry();
  });

  it('1. Handles invalid keywords and gibberish with zero volume and Low confidence', () => {
    const res = estimateSearchVolumeAdvanced({ keyword: 'asdfghjkl' });
    expect(res.likelyEstimate).toBe(0);
    expect(res.confidenceTier).toBe('Low');
    expect(res.confidenceScore).toBe(0);
    expect(res.sourceStream).toBe('heuristic-fallback');
    expect(res.evidenceExplanation).toContain('Linguistic Validation Failed');
  });

  it('2. Evaluates commercial root search terms with dynamic heuristic model', () => {
    const res = estimateSearchVolumeAdvanced({ keyword: 'water bottle', marketplace: 'US' });
    expect(res.likelyEstimate).toBeGreaterThan(5000);
    expect(res.confidenceTier).toBe('Medium');
    expect(res.sourceStream).toBe('heuristic-fallback');
    expect(res.provenance.classification).toBe('modeled heuristic');
  });

  it('3. Handles long-tail terms with transparent heuristic fallback and conservative uncertainty bounds', () => {
    const res = estimateSearchVolumeAdvanced({ keyword: 'stainless steel ice sphere mold for whiskey', marketplace: 'US', category: 'Home & Kitchen' });
    expect(res.likelyEstimate).toBeGreaterThan(0);
    expect(res.lowEstimate).toBeLessThanOrEqual(res.likelyEstimate);
    expect(res.highEstimate).toBeGreaterThanOrEqual(res.likelyEstimate);
    expect(res.sourceStream).toBe('heuristic-fallback');
    expect(res.provenance.modelVersion).toBe(SEARCH_VOLUME_MODEL_VERSION);
    expect(res.evidenceExplanation).toContain(SEARCH_VOLUME_MODEL_VERSION);
  });

  it('4. Respects imported overrides (direct observed volume from CSV)', () => {
    const res = estimateSearchVolumeAdvanced({ 
      keyword: 'custom coffee tamper', 
      importedVolume: 12500,
      marketplace: 'US'
    });
    expect(res.likelyEstimate).toBe(12500);
    expect(res.confidenceTier).toBe('High');
    expect(res.confidenceScore).toBe(95);
    expect(res.sourceStream).toBe('direct-observed');
    expect(res.provenance.isObserved).toBe(true);
    expect(res.lowEstimate).toBe(Math.round(12500 * 0.95));
    expect(res.highEstimate).toBe(Math.round(12500 * 1.05));
  });

  it('5. Applies marketplace size differences correctly (UK vs US)', () => {
    const usRes = estimateSearchVolumeAdvanced({ keyword: 'water bottle', marketplace: 'US' });
    const ukRes = estimateSearchVolumeAdvanced({ keyword: 'water bottle', marketplace: 'UK' });
    
    expect(usRes.likelyEstimate).toBeGreaterThan(0);
    // UK factor is 0.28 (rounded to nearest 50)
    expect(Math.abs(ukRes.likelyEstimate - usRes.likelyEstimate * 0.28)).toBeLessThanOrEqual(50);
    expect(ukRes.provenance.marketplace).toBe('UK');
  });

  it('6. Separates evidence streams and clarifies autocomplete vs direct search volume', () => {
    const autoRes = estimateSearchVolumeAdvanced({ 
      keyword: 'espresso puck screen', 
      autocompleteRank: 2, 
      hasLiveAutocomplete: true 
    });
    expect(autoRes.sourceStream).toBe('autocomplete-signal');
    expect(autoRes.evidenceExplanation).toContain('autocomplete suggest position #2');
    expect(autoRes.evidenceExplanation).not.toContain('Verified');
    expect(autoRes.provenance.classification).toBe('live autocomplete signal');
  });

  it('7. Implements calibration hooks and marketplace/category tuning', () => {
    setCategoryMarketplaceCalibration('Health & Supplements', 'DE', 1.5);
    const res = estimateSearchVolumeAdvanced({
      keyword: 'ashwagandha gummies',
      category: 'Health & Supplements',
      marketplace: 'DE'
    });
    expect(res.inputFeatures.calibrationMultiplier).toBe(1.5);
  });

  it('8. Ensures reproducibility and records input features & model version', () => {
    const input = { keyword: 'standing desk mat', marketplace: 'CA', category: 'Office Products' };
    const res1 = estimateSearchVolumeAdvanced(input);
    const res2 = estimateSearchVolumeAdvanced(input);

    expect(res1.likelyEstimate).toBe(res2.likelyEstimate);
    expect(res1.lowEstimate).toBe(res2.lowEstimate);
    expect(res1.highEstimate).toBe(res2.highEstimate);
    expect(res1.inputFeatures.modelVersion).toBe(SEARCH_VOLUME_MODEL_VERSION);
    expect(res1.inputFeatures.keyword).toBe('standing desk mat');
  });

  it('9. Calibrates Amazon Brand Analytics SFR-to-Search Volume logarithmic power-law curve', () => {
    // Top-Tier: SFR 1 -> 1,500,000+ searches/mo
    expect(sfrToMonthlySearchVolume(1)).toBeGreaterThanOrEqual(1500000);
    expect(monthlySearchVolumeToSFR(1500000)).toBe(1);

    // Mid-Tier: SFR 10,000 -> ~40,000 searches/mo
    const midVol = sfrToMonthlySearchVolume(10000);
    expect(midVol).toBeGreaterThanOrEqual(38000);
    expect(midVol).toBeLessThanOrEqual(42000);
    expect(monthlySearchVolumeToSFR(40000)).toBeGreaterThanOrEqual(9500);
    expect(monthlySearchVolumeToSFR(40000)).toBeLessThanOrEqual(10500);

    // Niche-Tier: SFR 100,000 -> ~1,500 searches/mo
    const nicheVol = sfrToMonthlySearchVolume(100000);
    expect(nicheVol).toBeGreaterThanOrEqual(1350);
    expect(nicheVol).toBeLessThanOrEqual(1650);
    expect(monthlySearchVolumeToSFR(1500)).toBeGreaterThanOrEqual(95000);
    expect(monthlySearchVolumeToSFR(1500)).toBeLessThanOrEqual(105000);

    // Long-Tail: SFR 500,000 -> ~300 searches/mo
    const longTailVol = sfrToMonthlySearchVolume(500000);
    expect(longTailVol).toBeGreaterThanOrEqual(270);
    expect(longTailVol).toBeLessThanOrEqual(330);
    expect(monthlySearchVolumeToSFR(300)).toBeGreaterThanOrEqual(475000);
    expect(monthlySearchVolumeToSFR(300)).toBeLessThanOrEqual(525000);
  });

  it('10. Calculates confidence bounds (+/- 15%) for market demand volatility', () => {
    const bounds = calculateVolumeConfidenceBounds(40000, 0.15);
    expect(bounds.likelyEstimate).toBe(40000);
    expect(bounds.lowEstimate).toBe(Math.round(40000 * 0.85));
    expect(bounds.highEstimate).toBe(Math.round(40000 * 1.15));
  });
});
