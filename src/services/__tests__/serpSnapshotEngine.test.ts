// src/services/__tests__/serpSnapshotEngine.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { 
  DemoFixtureSERPProvider, 
  UserAuthorizedImportSERPProvider, 
  LicensedApiSERPProvider, 
  calculateSERPGaps, 
  SERPSnapshotHistoryStore,
  SERPSnapshotCollection 
} from '../serpSnapshotEngine';

describe('SERP Snapshot & Competitive Relevancy Gap Engine', () => {
  let demoProvider: DemoFixtureSERPProvider;
  let importProvider: UserAuthorizedImportSERPProvider;
  let apiProvider: LicensedApiSERPProvider;
  let historyStore: SERPSnapshotHistoryStore;

  beforeEach(() => {
    demoProvider = new DemoFixtureSERPProvider();
    importProvider = new UserAuthorizedImportSERPProvider();
    apiProvider = new LicensedApiSERPProvider();
    historyStore = new SERPSnapshotHistoryStore();
  });

  it('1. Fetches and parses demo fixtures with correct source labeling and non-observed provenance', async () => {
    const snapshot = await demoProvider.fetchSnapshot('puck screen holder', 'US', 'Home & Kitchen');
    expect(snapshot.sourceType).toBe('demo-fixture');
    expect(snapshot.provenance.isObserved).toBe(false);
    expect(snapshot.items.length).toBe(10);
    expect(snapshot.items[0].asin).toBeDefined();
    expect(snapshot.items[0].title).toContain('puck screen holder');
  });

  it('2. Calculates exact title coverage, normalized coverage, sponsored density, and price dispersion', async () => {
    const snapshot = await demoProvider.fetchSnapshot('coffee tamper', 'US', 'Home & Kitchen');
    const gaps = calculateSERPGaps(snapshot);

    expect(gaps.totalResultsAnalyzed).toBe(10);
    expect(gaps.exactTitleCoveragePercent).toBeGreaterThanOrEqual(0);
    expect(gaps.normalizedTitleCoveragePercent).toBeGreaterThanOrEqual(0);
    expect(gaps.sponsoredDensityPercent).toBe(30); // 3 out of 10 are sponsored in demo fixture
    expect(gaps.priceDispersion.min).toBe(9.99);
    expect(gaps.priceDispersion.max).toBe(49.99);
    expect(gaps.priceDispersion.mean).toBeGreaterThan(0);
    expect(gaps.sourceLabel).toContain('Demo Fixture');
    expect(gaps.isObserved).toBe(false);
  });

  it('3. Supports user-authorized imports and enforces observed provenance', async () => {
    const customSnapshot: SERPSnapshotCollection = {
      id: 'import_test_1',
      keyword: 'custom protein shaker',
      marketplace: 'US',
      category: 'Health & Supplements',
      retrievedTimestamp: Date.now(),
      sourceType: 'user-import',
      sourceName: 'User-Authorized CSV Report',
      items: [
        { rank: 1, asin: 'B0CUSTOM1', title: 'Custom Protein Shaker Bottle 28oz', brand: 'FitPro', price: 16.99, rating: 4.8, reviewCount: 500, isSponsored: false },
        { rank: 2, asin: 'B0CUSTOM2', title: 'Stainless Steel Protein Shaker', brand: 'HydroJug', price: 24.99, rating: 4.7, reviewCount: 820, isSponsored: true }
      ],
      provenance: {
        sourceName: 'User-Authorized CSV Report',
        classification: 'user-imported',
        retrievedTimestamp: Date.now(),
        marketplace: 'US',
        isObserved: true
      }
    };

    importProvider.registerSnapshot(customSnapshot);
    const fetched = await importProvider.fetchSnapshot('custom protein shaker', 'US');
    const gaps = calculateSERPGaps(fetched);

    expect(fetched.sourceType).toBe('user-import');
    expect(fetched.provenance.isObserved).toBe(true);
    expect(gaps.totalResultsAnalyzed).toBe(2);
    expect(gaps.isObserved).toBe(true);
    expect(gaps.sourceLabel).toContain('Observed / Authorized');
  });

  it('4. Supports approved licensed API provider snapshots', async () => {
    const mockSnapshot = {
      id: 'licensed_snapshot_yoga_mat_123',
      keyword: 'yoga mat',
      marketplace: 'US',
      category: 'Sports & Outdoors',
      retrievedTimestamp: Date.now(),
      sourceType: 'licensed-api' as const,
      sourceName: 'Rainforest SERP API',
      items: [
        { rank: 1, asin: 'B0REAL1111', title: 'Real Observed Yoga Mat', brand: 'BrandA', price: 29.99, rating: 4.8, reviewCount: 500, isSponsored: false }
      ],
      provenance: {
        sourceName: 'Rainforest SERP API',
        classification: 'licensed/provider data' as const,
        retrievedTimestamp: Date.now(),
        marketplace: 'US',
        category: 'Sports & Outdoors',
        modelVersion: 'v3.0.0-licensed-api',
        isObserved: true
      }
    };

    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({
        success: true,
        available: true,
        snapshot: mockSnapshot
      })
    }) as any;

    try {
      const licensedSnapshot = await apiProvider.fetchSnapshot('yoga mat', 'US', 'Sports & Outdoors');
      const gaps = calculateSERPGaps(licensedSnapshot);

      expect(licensedSnapshot.sourceType).toBe('licensed-api');
      expect(licensedSnapshot.provenance.isObserved).toBe(true);
      expect(gaps.totalResultsAnalyzed).toBe(1);
      expect(gaps.isObserved).toBe(true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('5. Enables temporal comparison and history tracking across snapshots', async () => {
    const keyword = 'standing desk mat';
    const snapshot1 = await demoProvider.fetchSnapshot(keyword, 'US');
    
    // Simulate time passing and price/rank shift in next snapshot
    const snapshot2: SERPSnapshotCollection = {
      ...snapshot1,
      id: snapshot1.id + '_v2',
      retrievedTimestamp: snapshot1.retrievedTimestamp + 86400000,
      items: [
        ...snapshot1.items.map(item => {
          if (item.rank === 1) return { ...item, rank: 2, price: 34.99 }; // rank dropped, price increased
          if (item.rank === 2) return { ...item, rank: 1 }; // rank improved
          return item;
        }),
        { rank: 11, asin: 'B0NEWENTRANT', title: 'Brand New Standing Desk Mat 2026', brand: 'Newcomer', price: 22.00, rating: 4.5, reviewCount: 45, isSponsored: false }
      ]
    };

    historyStore.addSnapshot(snapshot1);
    historyStore.addSnapshot(snapshot2);

    const comparison = historyStore.compareLatest(keyword, 'US');
    expect(comparison).not.toBeNull();
    expect(comparison?.rankShifts.length).toBeGreaterThan(0);
    expect(comparison?.priceChanges.length).toBeGreaterThan(0);
    expect(comparison?.newEntrants.length).toBe(1);
    expect(comparison?.newEntrants[0].asin).toBe('B0NEWENTRANT');
  });
});
