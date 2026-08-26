import { describe, it, expect, beforeEach } from 'vitest';
import {
  estimateSearchVolumeAdvanced,
  getCategoryMarketplaceCalibration,
  resetCalibrationRegistry
} from '../searchVolumeEstimator';

describe('Calibration and Data Path Engine', () => {
  beforeEach(() => {
    resetCalibrationRegistry();
  });

  it('evaluates category marketplace calibration factor correctly', () => {
    const factor = getCategoryMarketplaceCalibration('Health & Supplements', 'DE');
    expect(factor).toBeGreaterThan(0);
  });

  it('estimates search volume with calibration data path', () => {
    const res = estimateSearchVolumeAdvanced({ keyword: 'vitamins', category: 'Health & Supplements', marketplace: 'DE' });
    expect(res.likelyEstimate).toBeGreaterThanOrEqual(0);
  });
});
