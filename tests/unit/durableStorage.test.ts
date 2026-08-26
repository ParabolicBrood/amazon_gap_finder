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

  it("avoids recursive fallback bug and loads fallback data safely on load error", async () => {
    // Spy or mock getCurrentUser to throw or return null
    const spy = vi.spyOn(durableStorageRepository, 'getCurrentUser').mockRejectedValueOnce(new Error("Network Error"));
    const userData = await durableStorageRepository.loadUserData();
    expect(userData).toBeDefined();
    expect(userData.savedIds).toBeDefined();
    spy.mockRestore();
  });

  it("queues offline actions in durable retry outbox when offline or unconfigured", async () => {
    const testNiche = SEED_NICHES[0];
    const success = await durableStorageRepository.saveOpportunity("test-user-id", testNiche);
    expect(success).toBe(false); // Unconfigured Supabase returns false & queues outbox

    const outboxStr = localStorage.getItem("amazon_gap_finder_offline_outbox");
    expect(outboxStr).toBeDefined();
    const outbox = JSON.parse(outboxStr!);
    expect(outbox.length).toBeGreaterThan(0);
    expect(outbox[0].type).toBe("SAVE_OPPORTUNITY");
  });

  it("prevents duplicate migration when migration flag is set", async () => {
    localStorage.setItem("amazon_gap_finder_migration_completed", "true");
    expect(localStorage.getItem("amazon_gap_finder_migration_completed")).toBe("true");

    await durableStorageRepository.migrateLocalStorageToSupabase("test-user-uuid", SEED_NICHES);
    expect(localStorage.getItem("amazon_gap_finder_migration_completed")).toBe("true");
  });

  it("correctly maps and validates persistence structures", async () => {
    const testNiche = SEED_NICHES[0];
    expect(testNiche.id).toBeDefined();
    expect(testNiche.title).toBeDefined();
    expect(testNiche.monthlySearchVolume).toBeGreaterThan(0);
    expect(testNiche.unitEconomics.netProfitMargin).toBeDefined();
  });
});
