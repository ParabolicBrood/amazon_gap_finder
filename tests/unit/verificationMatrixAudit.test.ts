import { describe, it, expect } from "vitest";
import {
  analyzeBlueOceanKeyword,
  calculateEstimatedSearchVolume,
  segmentPage1Competitors
} from "../../src/services/blueOceanMethodEngine";
import { extractIntentTokens } from "../../src/services/transformersIntentEngine";
import {
  generateProductionBlueprint,
  AUTOPILOT_CATEGORIES,
  AutoPilotHunterSession
} from "../../src/services/autopilotHunterEngine";
import { evaluatePathBRegulatoryGate } from "../../src/services/dataSanitizer";
import { getFallbackSerpListings } from "../../src/services/clientLiveScraper";

describe("Verification Matrix Subsystem Audit", () => {
  it("Matrix 1: Query 'gluta tea' -> Category: Grocery & Gourmet Food | Form-Factor: Tea/Beverage | No hardware strings", () => {
    const tokens = extractIntentTokens("gluta tea");
    expect(tokens.formFactor).toBe("tea");

    const pathBGate = evaluatePathBRegulatoryGate("gluta tea");
    expect(pathBGate.isPurged).toBe(false);
    expect(pathBGate.isApprovedSafeFormat).toBe(true);

    const blueprint = generateProductionBlueprint(
      "gluta tea",
      24.99,
      tokens.formFactor || "tea",
      "Grocery & Gourmet Food"
    );

    // Assert category and form factor alignment
    expect(blueprint.physicalPivot.toLowerCase()).toContain("tea");
    expect(blueprint.alibabaRfqScript.toLowerCase()).toContain("conventional food/tea product");

    // Assert zero hardware strings in backend search terms and blueprint script
    const hardwareTerms = ["hardware", "bracket", "screw", "wrench", "mount", "holster", "clamp"];
    const allBlueprintText = (
      blueprint.defectSummary + " " +
      blueprint.physicalPivot + " " +
      blueprint.alibabaRfqScript + " " +
      blueprint.backendSearchTerms.join(" ")
    ).toLowerCase();

    for (const hw of hardwareTerms) {
      expect(allBlueprintText).not.toContain(hw);
    }
  });

  it("Matrix 2: Query 'berberine' -> Root Market Volume: >50,000/mo | No 100/mo clamping", () => {
    const rootVolumeEst = calculateEstimatedSearchVolume("berberine");
    expect(rootVolumeEst.estimatedVolume).toBeGreaterThan(50000);

    const fullAnalysis = analyzeBlueOceanKeyword("berberine");
    expect(fullAnalysis.estimatedMonthlySearches).toBeGreaterThan(50000);
    expect(fullAnalysis.estimatedMonthlySearches).not.toBe(100);
    expect(fullAnalysis.estimatedMonthlySearches).not.toBe(350);
  });

  it("Matrix 3: Query 'berberine powder' -> Format: Ingestible Powder | Group A vs Group B segmentation active", () => {
    const tokens = extractIntentTokens("berberine powder");
    expect(tokens.formFactor).toBe("powder");
    expect(tokens.coreNoun).toBe("berberine");

    const listings = getFallbackSerpListings("berberine powder");
    const breakdown = segmentPage1Competitors(listings, "berberine powder");

    // Group A (True Direct Competitors) vs Group B (Substitute Injections: Capsules/Gummies)
    expect(breakdown.directCompetitorsCount).toBeGreaterThan(0);
    expect(breakdown.substituteInjectionsCount).toBeGreaterThan(0);
    expect(breakdown.substituteFormFactors).toContain("capsule");
    expect(breakdown.substituteFormFactors).toContain("gummy");
    expect(breakdown.isHighUnmetDemand).toBe(true);
  });

  it("Matrix 4: Auto-Pilot Probing -> Uses natural root nouns across selected aliases (i=grocery, i=hpc, i=pets)", () => {
    const groceryCat = AUTOPILOT_CATEGORIES.find(c => c.alias === "grocery");
    const hpcCat = AUTOPILOT_CATEGORIES.find(c => c.alias === "hpc");
    const petsCat = AUTOPILOT_CATEGORIES.find(c => c.alias === "pets");

    expect(groceryCat).toBeDefined();
    expect(hpcCat).toBeDefined();
    expect(petsCat).toBeDefined();

    expect(groceryCat?.name).toBe("Grocery & Gourmet Food");
    expect(groceryCat?.sampleRoots).toContain("gluta tea");

    expect(hpcCat?.name).toBe("Health & Supplements");
    expect(hpcCat?.sampleRoots).toContain("berberine");

    expect(petsCat?.name).toBe("Pet Supplies");
    expect(petsCat?.sampleRoots).toContain("slow feeder");

    // Initialize AutoPilotHunterSession with grocery category to confirm probe initialization
    const session = new AutoPilotHunterSession({
      category: "Grocery & Gourmet Food",
      categoryAlias: "grocery",
      marketplace: "US",
      minGapPercent: 50,
      minSearchVolume: 500,
      targetPriceMin: 15,
      targetPriceMax: 100,
      stopAfterGapsFound: 2,
      explorationStrategy: "category-roots",
      durationMinutes: 5,
      probeIntervalMs: 500
    });

    const stats = session.getStats();
    expect(stats.status).toBe("idle");
  });
});
