import { describe, it, expect } from "vitest";
import { evaluatePathBRegulatoryGate } from "../../src/services/dataSanitizer";
import { analyzeBlueOceanKeyword } from "../../src/services/blueOceanMethodEngine";

describe("Path B Regulatory & Capital Protection Filter", () => {
  it("instantly purges terms containing dietary supplement claims", () => {
    const claims = ["cortisol support powder", "blood sugar support tea", "weight loss drink", "anxiety relief blend", "liver detox drops"];

    for (const claim of claims) {
      const res = evaluatePathBRegulatoryGate(claim);
      expect(res.isPurged).toBe(true);
      expect(res.classification).toBe("Path A (Dietary Supplement / FDA Gated)");
      expect(res.purgeReason).toContain("Instant Purge Gate");
    }
  });

  it("instantly purges trademarked brands", () => {
    const brands = ["liquid i.v. hydration", "bloom greens powder", "stanley tumbler straw", "alani nu energy"];

    for (const brand of brands) {
      const res = evaluatePathBRegulatoryGate(brand);
      expect(res.isPurged).toBe(true);
      expect(res.purgeReason).toContain("trademarked brand");
    }
  });

  it("instantly purges hazardous and gated physical items", () => {
    const gatedItems = ["aerosol spray bottle", "lithium battery charger", "heavy glass pitcher", "infant baby car seat"];

    for (const item of gatedItems) {
      const res = evaluatePathBRegulatoryGate(item);
      expect(res.isPurged).toBe(true);
      expect(res.purgeReason).toContain("hazardous");
    }
  });

  it("approves safe Path B conventional grocery and hardware formats", () => {
    const safeItems = [
      "herbal tea single ingredient powder",
      "espresso tamper holder organizer",
      "dog travel ramp for car",
      "single serve stick pack travel box"
    ];

    for (const item of safeItems) {
      const res = evaluatePathBRegulatoryGate(item);
      expect(res.isPurged).toBe(false);
      expect(res.isApprovedSafeFormat).toBe(true);
      expect(res.classification).toBe("Path B (Conventional Grocery/Hardware/Accessory)");
    }
  });

  it("sets viabilityScore to 0 and status to ❌ LOW DEMAND in blueOceanMethodEngine when purged", () => {
    const analysis = analyzeBlueOceanKeyword("cortisol blood sugar support powder");
    expect(analysis.viabilityScore).toBe(0);
    expect(analysis.status).toBe("❌ LOW DEMAND");
    expect(analysis.regulatoryGate?.isPurged).toBe(true);
  });
});
