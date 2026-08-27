import { describe, it, expect } from "vitest";
import { calculateEstimatedSearchVolume } from "../../src/services/blueOceanMethodEngine";

describe("Search Volume Calibration (Helium 10 & ABA Benchmarks)", () => {
  it("calibrates keyword volume with log-power long-tail model and evidence badge", () => {
    const res = calculateEstimatedSearchVolume("iphone charger", 1, 0, true);
    expect(res.estimatedVolume).toBeGreaterThan(0);
    expect(res.calibrationBadge).toBe("Helium 10 / ABA Benchmark Calibrated");
  });

  it("calibrates mid-tail query volume using Log-Power formula", () => {
    const res = calculateEstimatedSearchVolume("carnivore electrolytes", 1, 0, true);
    expect(res.estimatedVolume).toBeGreaterThan(0);
    expect(res.volumeRangeFormatted).toMatch(/\d+.*–.*\d+.*\/ mo/);
    expect(res.calibrationBadge).toBe("Helium 10 / ABA Benchmark Calibrated");
  });

  it("formats volume ranges cleanly e.g. '18,000 – 24,000 / mo'", () => {
    const res = calculateEstimatedSearchVolume("apigenin powder", 1, 0, true);
    expect(res.volumeRangeFormatted).toContain("–");
    expect(res.volumeRangeFormatted).toContain("/ mo");
  });

  it("returns 0 volume for invalid gibberish keyword", () => {
    const res = calculateEstimatedSearchVolume("asdfghjklqwerty", 1, 0, false);
    expect(res.estimatedVolume).toBe(0);
    expect(res.sfrTier).toContain("Unindexed");
  });
});
