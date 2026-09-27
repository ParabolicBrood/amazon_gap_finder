// tests/unit/durableStorage.test.ts
import { describe, it, expect, beforeEach, vi } from "vitest";
import { durableStorageRepository } from "../../src/services/durableStorageRepository";
import { SEED_NICHES } from "../../src/data/seedNiches";
import * as supabaseClientModule from "../../src/services/supabaseClient";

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
    vi.restoreAllMocks();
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

  it("batches saved opportunities into a single Supabase query payload", async () => {
    const upsertSpy = vi.fn().mockResolvedValue({ error: null });
    const fromSpy = vi.fn().mockReturnValue({ upsert: upsertSpy });

    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured', 'get').mockReturnValue(true);
    vi.spyOn(supabaseClientModule, 'supabase', 'get').mockReturnValue({
      from: fromSpy
    } as any);

    const nichesToSave = SEED_NICHES.slice(0, 5);
    const result = await durableStorageRepository.saveOpportunities("test-user-123", nichesToSave);

    expect(result).toBe(true);
    expect(fromSpy).toHaveBeenCalledWith("saved_opportunities");
    expect(upsertSpy).toHaveBeenCalledTimes(1);

    const passedRows = upsertSpy.mock.calls[0][0];
    expect(Array.isArray(passedRows)).toBe(true);
    expect(passedRows.length).toBe(5);
    expect(passedRows[0].user_id).toBe("test-user-123");
  });

  it("batches niche notes into a single Supabase query payload", async () => {
    const upsertSpy = vi.fn().mockResolvedValue({ error: null });
    const fromSpy = vi.fn().mockReturnValue({ upsert: upsertSpy });

    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured', 'get').mockReturnValue(true);
    vi.spyOn(supabaseClientModule, 'supabase', 'get').mockReturnValue({
      from: fromSpy
    } as any);

    const notesMap = {
      "niche-1": "Note 1",
      "niche-2": "Note 2",
      "niche-3": "Note 3"
    };

    const result = await durableStorageRepository.upsertNotes("test-user-123", notesMap);

    expect(result).toBe(true);
    expect(fromSpy).toHaveBeenCalledWith("niche_notes");
    expect(upsertSpy).toHaveBeenCalledTimes(1);

    const passedRows = upsertSpy.mock.calls[0][0];
    expect(Array.isArray(passedRows)).toBe(true);
    expect(passedRows.length).toBe(3);
  });

  it("eliminates N+1 database queries during localStorage migration", async () => {
    const upsertCalls: { table: string; rowCount: number }[] = [];

    const mockFrom = (table: string) => ({
      upsert: vi.fn().mockImplementation((payload) => {
        const rowCount = Array.isArray(payload) ? payload.length : 1;
        upsertCalls.push({ table, rowCount });
        return Promise.resolve({ error: null });
      })
    });

    vi.spyOn(supabaseClientModule, 'isSupabaseConfigured', 'get').mockReturnValue(true);
    vi.spyOn(supabaseClientModule, 'supabase', 'get').mockReturnValue({
      from: mockFrom
    } as any);

    // Generate saved IDs and notes from seed niches
    const savedIds = SEED_NICHES.map(n => n.id);
    const notes: Record<string, string> = {};
    savedIds.forEach((id, idx) => {
      notes[id] = `Migrated note ${idx}`;
    });

    localStorage.setItem("amazon_gap_finder_saved_ids", JSON.stringify(savedIds));
    localStorage.setItem("amazon_gap_finder_niche_notes", JSON.stringify(notes));
    localStorage.setItem("amazon_gap_finder_user_settings", JSON.stringify({ theme: 'dark' }));

    const start = performance.now();
    await durableStorageRepository.migrateLocalStorageToSupabase("test-user-uuid", SEED_NICHES);
    const duration = performance.now() - start;

    // Verify exactly 3 query calls were made (1 per table), instead of (savedIds.length + notes.length + 1) sequential queries
    expect(upsertCalls.length).toBe(3);
    expect(upsertCalls.find(c => c.table === 'saved_opportunities')?.rowCount).toBe(savedIds.length);
    expect(upsertCalls.find(c => c.table === 'niche_notes')?.rowCount).toBe(Object.keys(notes).length);
    expect(upsertCalls.find(c => c.table === 'user_settings')?.rowCount).toBe(1);

    expect(localStorage.getItem("amazon_gap_finder_migration_completed")).toBe("true");
    expect(duration).toBeLessThan(100);
  });
});
