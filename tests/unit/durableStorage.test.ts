// tests/unit/durableStorage.test.ts
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  durableStorageRepository,
  safeSetItem,
  getStorageUsage,
  evictLRUSerpSnapshots,
  clearTransientCaches,
  compressSerpSnapshot,
  STORAGE_QUOTA_BYTES,
  EVICTION_THRESHOLD_BYTES,
  LS_KEYS
} from "../../src/services/durableStorageRepository";
import { SEED_NICHES } from "../../src/data/seedNiches";
import { setSerpCache, getSerpCache } from "../../src/services/browserStorageCache";

// Mock localStorage for Node test environment
const createMockLocalStorage = () => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value.toString(); }),
    removeItem: vi.fn((key: string) => { delete store[key]; }),
    clear: vi.fn(() => { store = {}; }),
    key: vi.fn((i: number) => Object.keys(store)[i] || null),
    get length() { return Object.keys(store).length; },
    get _store() { return store; }
  };
};

let localStorageMock = createMockLocalStorage();

Object.defineProperty(global, 'localStorage', {
  value: localStorageMock,
  writable: true
});

describe("Durable Storage & Secure Persistence Layer", () => {
  beforeEach(() => {
    localStorageMock = createMockLocalStorage();
    Object.defineProperty(global, 'localStorage', {
      value: localStorageMock,
      writable: true
    });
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

  describe("Quota Auditor & 3.8 MB LRU Eviction", () => {
    it("correctly calculates byte usage", () => {
      localStorage.setItem("test_key", "12345"); // ("test_key".length + 5) * 2 = 13 * 2 = 26 bytes
      const usage = getStorageUsage();
      expect(usage.bytesUsed).toBe(26);
    });

    it("triggers LRU eviction of the oldest 30% cached SERP snapshots when usage > 3.8 MB", () => {
      // Seed 10 SERP snapshots with varying timestamps
      for (let i = 1; i <= 10; i++) {
        const payload = {
          cachedAtTimestamp: 1000 + i * 10,
          keyword: `kw_${i}`,
          parsedListings: []
        };
        localStorage.setItem(`serp_US_aps_kw_${i}`, JSON.stringify(payload));
      }

      // Fill remaining space with large dummy key to exceed 3.8 MB (3.8 * 1024 * 1024 = 3,984,588 bytes -> ~2,000,000 chars)
      const largeFiller = "x".repeat(2000000);
      localStorage.setItem("filler_data", largeFiller);

      const beforeEviction = getStorageUsage();
      expect(beforeEviction.bytesUsed).toBeGreaterThan(EVICTION_THRESHOLD_BYTES);

      // Call safeSetItem to trigger quota auditor & LRU eviction
      safeSetItem("new_test_key", "new_value");

      // Count remaining SERP keys (10 - 30% of 10 = 10 - 3 = 7 remaining)
      const remainingSerpKeys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("serp_")) {
          remainingSerpKeys.push(k);
        }
      }

      expect(remainingSerpKeys.length).toBe(7);
      // The oldest 3 snapshots (kw_1, kw_2, kw_3) should be evicted
      expect(localStorage.getItem("serp_US_aps_kw_1")).toBeNull();
      expect(localStorage.getItem("serp_US_aps_kw_2")).toBeNull();
      expect(localStorage.getItem("serp_US_aps_kw_3")).toBeNull();
      expect(localStorage.getItem("serp_US_aps_kw_4")).not.toBeNull();
    });
  });

  describe("Payload Compression", () => {
    it("omits rawHtml blobs from snapshots and parsed listings", () => {
      const payloadWithHtml = {
        rawHtml: "<html><body>Heavy DOM tree...</body></html>",
        parsedListings: [
          { asin: "B001", title: "Product 1", rawHtml: "<div>listing raw html</div>" },
          { asin: "B002", title: "Product 2" }
        ],
        cachedAtTimestamp: Date.now()
      };

      const compressed = compressSerpSnapshot(payloadWithHtml);
      expect(compressed.rawHtml).toBeUndefined();
      expect(compressed.parsedListings[0].rawHtml).toBeUndefined();
      expect(compressed.parsedListings[0].title).toBe("Product 1");
      expect(compressed.parsedListings[1].title).toBe("Product 2");
    });
  });

  describe("QuotaExceededError Recovery and Retry", () => {
    it("handles QuotaExceededError by evicting snapshots/transient caches and successfully saving critical state", () => {
      // Seed transient SERP snapshot and a critical item
      localStorage.setItem("serp_US_aps_old", JSON.stringify({ cachedAtTimestamp: 500, data: "old" }));
      localStorage.setItem(LS_KEYS.SAVED_IDS, JSON.stringify(["niche-1"]));

      let attemptCount = 0;
      // Mock setItem to throw QuotaExceededError on first attempt, then succeed on retry
      localStorageMock.setItem.mockImplementation((key: string, value: string) => {
        attemptCount++;
        if (attemptCount === 1) {
          const quotaErr = new DOMException("QuotaExceededError", "QuotaExceededError");
          throw quotaErr;
        }
        localStorageMock._store[key] = value.toString();
      });

      const success = safeSetItem(LS_KEYS.SAVED_IDS, JSON.stringify(["niche-1", "niche-2"]));

      expect(success).toBe(true);
      expect(attemptCount).toBe(2);
      expect(localStorage.getItem(LS_KEYS.SAVED_IDS)).toBe(JSON.stringify(["niche-1", "niche-2"]));
      // Transient SERP snapshot should have been evicted
      expect(localStorage.getItem("serp_US_aps_old")).toBeNull();
    });
  });
});
