import { describe, it, expect, vi } from "vitest";
import {
  AutoPilotHunterSession,
  isIngestibleDepartment
} from "../../src/services/autopilotHunterEngine";
import {
  isRecognizedBigBrand,
  containsTypoOrGarbledToken
} from "../../src/services/titleIntentParser";
import {
  isIngestibleBlacklisted
} from "../../src/services/reviewDefectMiningEngine";

describe("Auto-Pilot Hunter Engine - Gaps Check, Brand Gate, Ingestible Isolation & Typo Gate", () => {

  it("asserts Continuous Mode does NOT stop after 10 gaps when stopAfterGapsFound is -1", async () => {
    const session = new AutoPilotHunterSession({
      marketplace: "US",
      category: "Grocery & Gourmet Food",
      categoryAlias: "grocery",
      durationMinutes: -1, // continuous mode
      probeIntervalMs: 10,
      explorationStrategy: "category-roots",
      minGapPercent: 50,
      minSearchVolume: 100,
      targetPriceMin: 5,
      targetPriceMax: 100,
      soundAlerts: false,
      autoSaveGaps: false,
      stopAfterGapsFound: -1, // no limit
      customSeedPrefixes: ["herbal tea"]
    });

    let stopReason: string | undefined = undefined;
    session.onComplete = (summary) => {
      // Completed summary
    };

    session.start();

    // Mock discovering 12 gaps directly in session stats to verify limit is ignored
    const stats = session.getStats();
    session["sessionStats"].primeGapsFound = 12;
    session["sessionStats"].gapsFound = 12;

    await new Promise(r => setTimeout(r, 100));

    // Session should still be running and not stopped
    expect(session.getStats().status).toBe("running");

    session.stop("user_stopped");
    expect(session.getStats().status).toBe("completed");
  });

  it("asserts metamucil unflavored powder is filtered out by the Brand Gate", () => {
    const brandTerm1 = "metamucil unflavored powder";
    const brandTerm2 = "crystal light packets";
    const brandTerm3 = "gatorade zero";
    const brandTerm4 = "isopure protein";
    const nonBrandTerm = "organic unflavored matcha powder";

    expect(isRecognizedBigBrand(brandTerm1)).toBe(true);
    expect(isRecognizedBigBrand(brandTerm2)).toBe(true);
    expect(isRecognizedBigBrand(brandTerm3)).toBe(true);
    expect(isRecognizedBigBrand(brandTerm4)).toBe(true);
    expect(isRecognizedBigBrand(nonBrandTerm)).toBe(false);
  });

  it("asserts nail dip powder kit is blocked under Grocery & Gourmet Food", () => {
    const nonFoodTerm1 = "nail dip powder kit";
    const nonFoodTerm2 = "chrome nail powder kit";
    const nonFoodTerm3 = "powder insecticide";
    const nonFoodTerm4 = "toilet tank cleaner";
    const foodTerm = "organic elderberry tea powder";

    expect(isIngestibleDepartment("Grocery & Gourmet Food")).toBe(true);
    expect(isIngestibleDepartment("Health & Household")).toBe(true);
    expect(isIngestibleDepartment("Kitchen & Dining")).toBe(false);

    expect(isIngestibleBlacklisted(nonFoodTerm1)).toBe(true);
    expect(isIngestibleBlacklisted(nonFoodTerm2)).toBe(true);
    expect(isIngestibleBlacklisted(nonFoodTerm3)).toBe(true);
    expect(isIngestibleBlacklisted(nonFoodTerm4)).toBe(true);
    expect(isIngestibleBlacklisted(foodTerm)).toBe(false);
  });

  it("asserts packets gor water is rejected as a typo", () => {
    const typoTerm1 = "packets gor water";
    const typoTerm2 = "herbal teaa bags";
    const typoTerm3 = "organic pwoder drink";
    const validTerm = "packets for water";

    expect(containsTypoOrGarbledToken(typoTerm1)).toBe(true);
    expect(containsTypoOrGarbledToken(typoTerm2)).toBe(true);
    expect(containsTypoOrGarbledToken(typoTerm3)).toBe(true);
    expect(containsTypoOrGarbledToken(validTerm)).toBe(false);
  });

});
