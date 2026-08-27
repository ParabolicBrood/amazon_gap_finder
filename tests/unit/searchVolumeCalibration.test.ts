import { describe, it, expect } from "vitest";
import { calculateEstimatedSearchVolume } from "../../src/services/blueOceanMethodEngine";

describe("Search Volume Calibration (Helium 10 & ABA Benchmarks)", () => {
  it("returns 0 volume and unavailable status when live scrape is missing", () => {
    const res = calculateEstimatedSearchVolume("iphone charger", 1, 0, true);
    expect(res.estimatedVolume).toBe(0);
    expect(res.volumeRangeFormatted).toBe("[UNAVAILABLE]");
  });

  it("returns 0 volume for invalid gibberish keyword", () => {
    const res = calculateEstimatedSearchVolume("asdfghjklqwerty", 1, 0, false);
    expect(res.estimatedVolume).toBe(0);
    expect(res.sfrTier).toContain("Unindexed");
  });
});
