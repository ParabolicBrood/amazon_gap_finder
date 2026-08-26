// src/services/calibrationReportEngine.ts
import { durableStorageRepository, CalibrationOutcome, SearchVolumeObservation } from './durableStorageRepository';

export interface CategoryMarketplaceErrorMetric {
  marketplace: string;
  category: string;
  sampleCount: number;
  intervalCoveragePercent: number; // Percentage of actuals falling within [lowEstimate, highEstimate]
  mape: number;                    // Mean Absolute Percentage Error (%)
  mae: number;                     // Mean Absolute Error
  rmse: number;                    // Root Mean Squared Error
  meanBiasMultiplier: number;      // Mean ratio of (actual / predicted_likely)
  recommendedMultiplier: number;   // Clamped multiplier [0.2, 5.0]
}

export interface CalibrationReport {
  generatedAt: number;
  totalObservationsAnalyzed: number;
  overallIntervalCoveragePercent: number;
  overallMape: number;
  overallMae: number;
  overallRmse: number;
  overallMeanBias: number;
  metricsByMarketplaceCategory: CategoryMarketplaceErrorMetric[];
}

export const calibrationReportEngine = {
  /**
   * Record a search volume observation and its resulting calibration outcome
   */
  async recordObservationAndCalibration(
    observation: Omit<SearchVolumeObservation, 'id' | 'createdAt'>,
    actualObservedVolume?: number
  ): Promise<{ obsId: string; outcome?: CalibrationOutcome }> {
    const obsId = `obs-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const fullObs: SearchVolumeObservation = {
      ...observation,
      id: obsId,
      createdAt: Date.now()
    };

    await durableStorageRepository.saveSearchVolumeObservation(fullObs);

    let outcome: CalibrationOutcome | undefined;
    if (actualObservedVolume !== undefined && actualObservedVolume >= 0) {
      const predLikely = Math.max(1, observation.likelyEstimate);
      const errAmount = actualObservedVolume - predLikely;
      const errPercent = Number(((Math.abs(errAmount) / Math.max(1, actualObservedVolume)) * 100).toFixed(2));
      const isCovered = actualObservedVolume >= observation.lowEstimate && actualObservedVolume <= observation.highEstimate;
      const calibMultiplier = Number((actualObservedVolume / predLikely).toFixed(4));

      outcome = {
        id: `calib-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        observationId: obsId,
        keyword: observation.keyword,
        marketplace: observation.marketplace,
        category: observation.category,
        predictedLow: observation.lowEstimate,
        predictedLikely: predLikely,
        predictedHigh: observation.highEstimate,
        actualObservedVolume,
        errorAmount: errAmount,
        errorPercent: errPercent,
        covered: isCovered,
        calibrationMultiplier: calibMultiplier,
        recordedAt: Date.now()
      };

      await durableStorageRepository.saveCalibrationOutcome(outcome);

      // Dynamically update durable multiplier for this category + marketplace
      const outcomes = await durableStorageRepository.getCalibrationOutcomes({
        marketplace: observation.marketplace,
        category: observation.category
      });
      if (outcomes.length > 0) {
        const sumBias = outcomes.reduce((acc, o) => acc + (o.actualObservedVolume / Math.max(1, o.predictedLikely)), 0);
        const meanBias = sumBias / outcomes.length;
        await durableStorageRepository.saveDurableCalibrationMultiplier(observation.category, observation.marketplace, meanBias);
      }
    }

    return { obsId, outcome };
  },

  /**
   * Generate a comprehensive calibration report with coverage and error metrics
   */
  async generateCalibrationReport(filter?: { marketplace?: string; category?: string }): Promise<CalibrationReport> {
    const outcomes = await durableStorageRepository.getCalibrationOutcomes(filter);

    if (outcomes.length === 0) {
      return {
        generatedAt: Date.now(),
        totalObservationsAnalyzed: 0,
        overallIntervalCoveragePercent: 0,
        overallMape: 0,
        overallMae: 0,
        overallRmse: 0,
        overallMeanBias: 1.0,
        metricsByMarketplaceCategory: []
      };
    }

    const totalObs = outcomes.length;
    const coveredCount = outcomes.filter(o => o.covered).length;
    const overallCoverage = Number(((coveredCount / totalObs) * 100).toFixed(2));

    const totalMape = outcomes.reduce((acc, o) => acc + o.errorPercent, 0) / totalObs;
    const totalMae = outcomes.reduce((acc, o) => acc + Math.abs(o.errorAmount), 0) / totalObs;
    const totalSse = outcomes.reduce((acc, o) => acc + Math.pow(o.errorAmount, 2), 0);
    const totalRmse = Math.sqrt(totalSse / totalObs);
    const totalMeanBias = outcomes.reduce((acc, o) => acc + (o.actualObservedVolume / Math.max(1, o.predictedLikely)), 0) / totalObs;

    // Group by Marketplace & Category
    const grouped = new Map<string, CalibrationOutcome[]>();
    for (const o of outcomes) {
      const key = `${o.marketplace}___${o.category}`;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(o);
    }

    const metricsByMarketplaceCategory: CategoryMarketplaceErrorMetric[] = [];
    for (const [key, list] of grouped.entries()) {
      const [mkt, cat] = key.split('___');
      const count = list.length;
      const cov = (list.filter(item => item.covered).length / count) * 100;
      const mape = list.reduce((acc, item) => acc + item.errorPercent, 0) / count;
      const mae = list.reduce((acc, item) => acc + Math.abs(item.errorAmount), 0) / count;
      const sse = list.reduce((acc, item) => acc + Math.pow(item.errorAmount, 2), 0);
      const rmse = Math.sqrt(sse / count);
      const meanBias = list.reduce((acc, item) => acc + (item.actualObservedVolume / Math.max(1, item.predictedLikely)), 0) / count;
      const recMultiplier = Math.max(0.2, Math.min(5.0, meanBias));

      metricsByMarketplaceCategory.push({
        marketplace: mkt,
        category: cat,
        sampleCount: count,
        intervalCoveragePercent: Number(cov.toFixed(2)),
        mape: Number(mape.toFixed(2)),
        mae: Number(mae.toFixed(1)),
        rmse: Number(rmse.toFixed(1)),
        meanBiasMultiplier: Number(meanBias.toFixed(4)),
        recommendedMultiplier: Number(recMultiplier.toFixed(4))
      });
    }

    return {
      generatedAt: Date.now(),
      totalObservationsAnalyzed: totalObs,
      overallIntervalCoveragePercent: overallCoverage,
      overallMape: Number(totalMape.toFixed(2)),
      overallMae: Number(totalMae.toFixed(1)),
      overallRmse: Number(totalRmse.toFixed(1)),
      overallMeanBias: Number(totalMeanBias.toFixed(4)),
      metricsByMarketplaceCategory
    };
  }
};
