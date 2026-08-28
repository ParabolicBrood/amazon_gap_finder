import { describe, it, expect } from "vitest";
import {
  evaluatePathBRegulatoryGate,
  FDA_MEDICAL_CLAIM_FLAGS,
  RESTRICTED_BOTANICALS_INGREDIENTS,
  EPA_PESTICIDE_TRIGGERS,
  HAZARDOUS_GATED_ITEMS
} from "../../src/services/pathBRegulatoryFilter";
import { analyzeBlueOceanKeyword } from "../../src/services/blueOceanMethodEngine";

describe("Path B Regulatory & Capital Protection Filter", () => {
  it("instantly purges terms containing FDA medical & disease claims with remediation guidance", () => {
    const claims = [
      "cure cancer tea",
      "treat diabetes drink",
      "weight loss guaranteed powder",
      "anti-inflammatory prescription blend",
      "cortisol support powder",
      "blood sugar support tea"
    ];

    for (const claim of claims) {
      const res = evaluatePathBRegulatoryGate(claim);
      expect(res.isPurged).toBe(true);
      expect(res.classification).toBe("Path A (Dietary Supplement / FDA Gated)");
      expect(res.purgeReason).toContain("Instant Purge Gate");
      expect(res.remediationGuidance).toContain("Avoid disease claims in bullet points");
    }
  });

  it("instantly purges restricted & gated botanicals with remediation guidance", () => {
    const restrictedBotanicals = [
      "cbd organic oil",
      "hemp extract drops",
      "kava relaxing tea",
      "ephedra extract blend",
      "synephrine energy drink"
    ];

    for (const item of restrictedBotanicals) {
      const res = evaluatePathBRegulatoryGate(item);
      expect(res.isPurged).toBe(true);
      expect(res.classification).toBe("Path A (Dietary Supplement / FDA Gated)");
      expect(res.purgeReason).toContain("restricted or gated botanical");
      expect(res.remediationGuidance).toContain("Restricted or gated botanical/ingredient");
    }
  });

  it("instantly purges EPA pesticide triggers with EPA registration remediation guidance", () => {
    const pesticideTriggers = [
      "antimicrobial kitchen spray",
      "antibacterial dish cloth",
      "disinfectant surface wipes",
      "mold-killing tile cleaner",
      "mosquito repellent wristband"
    ];

    for (const item of pesticideTriggers) {
      const res = evaluatePathBRegulatoryGate(item);
      expect(res.isPurged).toBe(true);
      expect(res.purgeReason).toContain("EPA pesticide trigger word");
      expect(res.remediationGuidance).toContain("Requires EPA registration number before listing");
    }
  });

  it("instantly purges hazmat and dangerous goods items with SDS guidance", () => {
    const hazmatItems = [
      "lithium battery pack",
      "flammable camping gas",
      "butane torch lighter",
      "aerosol spray bottle"
    ];

    for (const item of hazmatItems) {
      const res = evaluatePathBRegulatoryGate(item);
      expect(res.isPurged).toBe(true);
      expect(res.purgeReason).toContain("hazardous");
      expect(res.remediationGuidance).toContain("Hazmat SDS (Safety Data Sheet) clearance required");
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
