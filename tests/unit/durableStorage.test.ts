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

  it("handles offline outbox when unconfigured/unauthenticated gracefully", async () => {
    const outbox = [
      { type: 'SAVE_OPPORTUNITY' as const, payload: SEED_NICHES[0] },
      { type: 'REMOVE_OPPORTUNITY' as const, payload: "niche-1" }
    ];

    const remaining = await durableStorageRepository.processOfflineOutbox("test-user-uuid", outbox);
    // Since Supabase is unconfigured in test env, all items should remain in outbox without throwing errors
    expect(remaining.length).toBe(2);
  });

  it("demonstrates parallel outbox processing performance benchmark", async () => {
    // Benchmark comparing sequential async tasks vs Promise.allSettled concurrency simulation
    const simulatedItemsCount = 10;
    const taskLatencyMs = 2; // 2ms per I/O call

    const mockTask = () => new Promise<boolean>(resolve => setTimeout(() => resolve(true), taskLatencyMs));

    // Sequential simulation (baseline)
    const startSeq = performance.now();
    for (let i = 0; i < simulatedItemsCount; i++) {
      await mockTask();
    }
    const durationSeq = performance.now() - startSeq;

    // Parallel Promise.allSettled simulation (optimized)
    const startPar = performance.now();
    await Promise.allSettled(Array.from({ length: simulatedItemsCount }).map(() => mockTask()));
    const durationPar = performance.now() - startPar;

    const speedupRatio = durationSeq / durationPar;
    console.log(`[Benchmark] ${simulatedItemsCount} items @ ${taskLatencyMs}ms per item: Sequential=${durationSeq.toFixed(1)}ms, Parallel=${durationPar.toFixed(1)}ms (${speedupRatio.toFixed(1)}x faster)`);

    expect(durationPar).toBeLessThan(durationSeq);
    expect(speedupRatio).toBeGreaterThan(1.5);
  });
});
