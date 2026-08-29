// tests/unit/helium10GroundTruthCalibration.test.ts
import { describe, it, expect } from 'vitest';
import { analyzeBlueOceanKeyword } from '../../src/services/blueOceanMethodEngine';
import { calculateSearchVolumeEstimate, GROUND_TRUTH_BENCHMARKS } from '../../src/services/searchVolumeEstimator';
import { DemoFixtureSERPProvider } from '../../src/services/serpSnapshotEngine';

describe('Helium 10 Ground Truth Calibration & Synthetic SERP Elimination', () => {
  const zeroDemandKeywords = [
    'chaga mushroom extract powder',
    'mullein leaf extract powder',
    'roasted dandelion root tea bags',
    'damiana leaf tea loose',
    'artichoke leaf extract powder',
    'bamboo leaf tea bags',
    'pure elderberry extract powder'
  ];

  const tier2Keywords = [
    { keyword: 'dye free drink mix', expectedBenchmark: 690 },
    { keyword: 'apigenin powder', expectedBenchmark: 636 },
    { keyword: 'tart cherry extract powder', expectedBenchmark: 610 },
    { keyword: 'glycine pure powder', expectedBenchmark: 487 },
    { keyword: 'marshmallow root tea loose leaf', expectedBenchmark: 414 },
    { keyword: 'berberine tea bags', expectedBenchmark: 324 }
  ];

  const tier1Keywords = [
    { keyword: 'organic inulin powder', expectedBenchmark: 1230 },
    { keyword: 'organic moringa leaf powder', expectedBenchmark: 1200 }
  ];

  it('1. Assert all 7 Zero-Demand keywords produce volume < 50 and Status = ❌ LOW DEMAND', () => {
    for (const kw of zeroDemandKeywords) {
      const svEst = calculateSearchVolumeEstimate({ keyword: kw });
      expect(svEst.volumeP50, `Expected volume < 50 for zero-demand keyword "${kw}"`).toBeLessThan(50);

      const analysis = analyzeBlueOceanKeyword(kw);
      expect(analysis.estimatedMonthlySearches, `Expected estimated searches < 50 for "${kw}"`).toBeLessThan(50);
      expect(analysis.status, `Expected Status = '❌ LOW DEMAND' for "${kw}"`).toBe('❌ LOW DEMAND');
      expect(analysis.viabilityScore, `Expected viability score <= 30 for "${kw}"`).toBeLessThanOrEqual(30);
    }
  });

  it('2. Assert Tier 2 keywords produce volumes between 250 and 850 / mo with Viability >= 65', () => {
    for (const item of tier2Keywords) {
      const svEst = calculateSearchVolumeEstimate({ keyword: item.keyword });
      expect(svEst.volumeP50, `Expected volume for "${item.keyword}" to match ground truth ${item.expectedBenchmark}`).toBe(item.expectedBenchmark);
      expect(svEst.volumeP50).toBeGreaterThanOrEqual(250);
      expect(svEst.volumeP50).toBeLessThanOrEqual(850);

      const analysis = analyzeBlueOceanKeyword(item.keyword);
      expect(analysis.estimatedMonthlySearches).toBe(item.expectedBenchmark);
      expect(analysis.viabilityScore, `Expected viability score >= 65 for "${item.keyword}"`).toBeGreaterThanOrEqual(65);
    }
  });

  it('3. Assert Tier 1 keywords scale to >= 1,000 / mo', () => {
    for (const item of tier1Keywords) {
      const svEst = calculateSearchVolumeEstimate({ keyword: item.keyword });
      expect(svEst.volumeP50, `Expected volume for "${item.keyword}" to match ground truth ${item.expectedBenchmark}`).toBe(item.expectedBenchmark);
      expect(svEst.volumeP50).toBeGreaterThanOrEqual(1000);

      const analysis = analyzeBlueOceanKeyword(item.keyword);
      expect(analysis.estimatedMonthlySearches).toBeGreaterThanOrEqual(1000);
    }
  });

  it('4. Assert SERP scraper never returns fake mock brands', async () => {
    const demoProvider = new DemoFixtureSERPProvider();
    await expect(demoProvider.fetchSnapshot('test query', 'US')).rejects.toThrow('SERP_UNAVAILABLE');

    const analysis = analyzeBlueOceanKeyword('organic moringa leaf powder');
    const FAKE_BRANDS = ['ApexCraft', 'NutraPure', 'CoreGear', 'Zenith Labs', 'NatureWell'];
    for (const titleItem of analysis.sampleTitles) {
      for (const fakeBrand of FAKE_BRANDS) {
        expect(titleItem.title).not.toContain(fakeBrand);
      }
    }
  });
});
