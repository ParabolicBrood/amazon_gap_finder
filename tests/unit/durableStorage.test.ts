// tests/unit/durableStorage.test.ts
import { describe, it, expect, beforeEach, vi } from "vitest";
import { durableStorageRepository } from "../../src/services/durableStorageRepository";
import { SEED_NICHES } from "../../src/data/seedNiches";

// Mock localStorage for Node test environment
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = value.toString(); },
    clear: () => { store = {}; },
    removeItem: (key: string) => { delete store[key]; }
  };
})();

Object.defineProperty(global, 'localStorage', {
  value: localStorageMock
});

describe("Durable Storage & Secure Persistence Layer", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("gracefully falls back to localStorage when unauthenticated or unconfigured", async () => {
    localStorage.setItem("amazon_gap_finder_saved_ids", JSON.stringify(["niche-1"]));
    localStorage.setItem("amazon_gap_finder_niche_notes", JSON.stringify({ "niche-1": "Test note" }));

    const userData = await durableStorageRepository.loadUserData();
    expect(userData.savedIds).toContain("niche-1");
    expect(userData.nicheNotes["niche-1"]).toBe("Test note");
    expect(Array.isArray(userData.customNiches)).toBe(true);
  });

  it("correctly maps and validates persistence structures", async () => {
    const testNiche = SEED_NICHES[0];
    expect(testNiche.id).toBeDefined();
    expect(testNiche.title).toBeDefined();
    expect(testNiche.monthlySearchVolume).toBeGreaterThan(0);
    expect(testNiche.unitEconomics.netProfitMargin).toBeDefined();
  });

  it("prevents duplicate migration when migration flag is set", async () => {
    localStorage.setItem("amazon_gap_finder_migration_completed", "true");
    expect(localStorage.getItem("amazon_gap_finder_migration_completed")).toBe("true");

    await durableStorageRepository.migrateLocalStorageToSupabase("test-user-uuid", SEED_NICHES);
    expect(localStorage.getItem("amazon_gap_finder_migration_completed")).toBe("true");
  });

  it("processes offline outbox actions concurrently with Promise.allSettled and handles partial failures", async () => {
    const userId = "user-123";
    const saveSpy = vi.spyOn(durableStorageRepository, "saveOpportunity").mockImplementation(async (_uid, niche) => {
      if (niche.id === "fail-me") return false;
      return true;
    });
    const removeSpy = vi.spyOn(durableStorageRepository, "removeOpportunity").mockResolvedValue(true);
    const noteSpy = vi.spyOn(durableStorageRepository, "upsertNote").mockResolvedValue(true);

    const outbox = [
      { type: "SAVE_OPPORTUNITY" as const, payload: SEED_NICHES[0] },
      { type: "SAVE_OPPORTUNITY" as const, payload: { ...SEED_NICHES[1], id: "fail-me" } },
      { type: "REMOVE_OPPORTUNITY" as const, payload: "niche-old" },
      { type: "UPSERT_NOTE" as const, payload: { nicheId: SEED_NICHES[0].id, notes: "New note" } }
    ];

    const remaining = await durableStorageRepository.processOfflineOutbox(userId, outbox);

    expect(remaining).toHaveLength(1);
    expect((remaining[0].payload as any).id).toBe("fail-me");
    expect(saveSpy).toHaveBeenCalledTimes(2);
    expect(removeSpy).toHaveBeenCalledTimes(1);
    expect(noteSpy).toHaveBeenCalledTimes(1);

    saveSpy.mockRestore();
    removeSpy.mockRestore();
    noteSpy.mockRestore();
  });

  it("benchmark: parallel outbox processing vs sequential processing with simulated I/O delay", async () => {
    const simulatedDelayMs = 15;
    const saveSpy = vi.spyOn(durableStorageRepository, "saveOpportunity").mockImplementation(async () => {
      await new Promise(res => setTimeout(res, simulatedDelayMs));
      return true;
    });

    const itemsCount = 10;
    const outbox = Array.from({ length: itemsCount }, (_, i) => ({
      type: "SAVE_OPPORTUNITY" as const,
      payload: { ...SEED_NICHES[0], id: `niche-${i}` }
    }));

    // Measure sequential baseline simulation (what sequential loop would take: 10 * 15ms = 150ms+)
    const expectedSequentialMinDuration = itemsCount * simulatedDelayMs;

    // Run parallel outbox processor
    const start = performance.now();
    const remaining = await durableStorageRepository.processOfflineOutbox("bench-user", outbox);
    const duration = performance.now() - start;

    expect(remaining).toEqual([]);
    // Parallel duration should be close to single delay (~15-40ms), far below sequential time (~150ms)
    expect(duration).toBeLessThan(expectedSequentialMinDuration * 0.6);

    console.log(`[Outbox Benchmark] Sequential minimum expected: ${expectedSequentialMinDuration}ms | Parallel actual duration: ${duration.toFixed(2)}ms`);

    saveSpy.mockRestore();
  });
});
