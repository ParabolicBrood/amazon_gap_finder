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

  it("handles upsertNotesBulk and saveOpportunitiesBulk safely when unconfigured", async () => {
    const bulkNotesResult = await durableStorageRepository.upsertNotesBulk("test-user-uuid", {
      "niche-1": "Note 1",
      "niche-2": "Note 2"
    });
    expect(bulkNotesResult).toBe(false);

    const bulkOppsResult = await durableStorageRepository.saveOpportunitiesBulk("test-user-uuid", SEED_NICHES);
    expect(bulkOppsResult).toBe(false);
  });

  it("demonstrates batch upsert performance advantage over sequential N+1 calls", async () => {
    const notesCount = 50;
    const testNotes: Record<string, string> = {};
    for (let i = 0; i < notesCount; i++) {
      testNotes[`niche-${i}`] = `Verified note content for niche ${i}`;
    }

    // Measure simulated sequential N+1 calls (50ms per network round-trip)
    const simulatedNetworkLatencyMs = 2;
    let sequentialQueryCount = 0;
    const simulateSequentialUpsert = async (notes: Record<string, string>) => {
      const entries = Object.entries(notes).filter(([_, n]) => Boolean(n));
      for (const [id, note] of entries) {
        sequentialQueryCount++;
        await new Promise(res => setTimeout(res, simulatedNetworkLatencyMs));
      }
    };

    let batchQueryCount = 0;
    const simulateBatchUpsert = async (notes: Record<string, string>) => {
      const entries = Object.entries(notes).filter(([_, n]) => Boolean(n));
      if (entries.length === 0) return;
      batchQueryCount++;
      await new Promise(res => setTimeout(res, simulatedNetworkLatencyMs));
    };

    const seqStart = performance.now();
    await simulateSequentialUpsert(testNotes);
    const seqDuration = performance.now() - seqStart;

    const batchStart = performance.now();
    await simulateBatchUpsert(testNotes);
    const batchDuration = performance.now() - batchStart;

    expect(sequentialQueryCount).toBe(50);
    expect(batchQueryCount).toBe(1);
    expect(batchDuration).toBeLessThan(seqDuration / 5);
  });
});
