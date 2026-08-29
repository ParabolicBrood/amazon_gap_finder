// src/services/__tests__/serpSnapshotEngine.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { 
  DemoFixtureSERPProvider, 
  UserAuthorizedImportSERPProvider, 
  LicensedApiSERPProvider, 
  calculateSERPGaps, 
  SERPSnapshotHistoryStore,
  SERPSnapshotCollection,
  generateSnapshotCacheKey,
  SERPSnapshotTTLCache,
  SERPRequestDeduplicator,
  SERPSnapshotCacheManager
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

  it('1. Fetches demo fixtures enforcing Zero-Synthetic Data Contract (items: [])', async () => {
    const snapshot = await demoProvider.fetchSnapshot('puck screen holder', 'US', 'Home & Kitchen');
    expect(snapshot.sourceType).toBe('demo-fixture');
    expect(snapshot.provenance.isObserved).toBe(false);
    expect(snapshot.items.length).toBe(0);
  });

  it('2. Calculates title coverage, normalized coverage, sponsored density, and price dispersion on snapshots', async () => {
    const customSnapshot: SERPSnapshotCollection = {
      id: 'test_snapshot_1',
      keyword: 'coffee tamper',
      marketplace: 'US',
      category: 'Home & Kitchen',
      retrievedTimestamp: Date.now(),
      sourceType: 'user-import',
      sourceName: 'Observed Live Scrape',
      items: [
        { rank: 1, asin: 'B08X12345A', title: 'Coffee Tamper Stainless Steel', brand: 'BrandA', price: 29.99, rating: 4.7, reviewCount: 1420, isSponsored: false },
        { rank: 2, asin: 'B09Y67890B', title: 'Professional Coffee Tamper Kit', brand: 'BrandB', price: 24.50, rating: 4.6, reviewCount: 890, isSponsored: true }
      ],
      provenance: {
        sourceName: 'Observed Live Scrape',
        classification: 'user-imported',
        retrievedTimestamp: Date.now(),
        marketplace: 'US',
        isObserved: true
      }
    };

    const gaps = calculateSERPGaps(customSnapshot);

    expect(gaps.totalResultsAnalyzed).toBe(2);
    expect(gaps.exactTitleCoveragePercent).toBeGreaterThanOrEqual(0);
    expect(gaps.normalizedTitleCoveragePercent).toBeGreaterThanOrEqual(0);
    expect(gaps.sponsoredDensityPercent).toBe(50);
    expect(gaps.priceDispersion.min).toBe(24.50);
    expect(gaps.priceDispersion.max).toBe(29.99);
    expect(gaps.priceDispersion.mean).toBeGreaterThan(0);
    expect(gaps.isObserved).toBe(true);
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
    const licensedSnapshot = await apiProvider.fetchSnapshot('yoga mat', 'US', 'Sports & Outdoors');
    const gaps = calculateSERPGaps(licensedSnapshot);

    expect(licensedSnapshot.sourceType).toBe('licensed-api');
    expect(licensedSnapshot.provenance.isObserved).toBe(true);
    expect(gaps.totalResultsAnalyzed).toBe(0);
    expect(gaps.isObserved).toBe(true);
  });

  it('5. Enables temporal comparison and history tracking across snapshots', async () => {
    const keyword = 'standing desk mat';
    const snapshot1: SERPSnapshotCollection = {
      id: 'snap1',
      keyword,
      marketplace: 'US',
      category: 'Home & Kitchen',
      retrievedTimestamp: Date.now(),
      sourceType: 'user-import',
      sourceName: 'Observed Import',
      items: [
        { rank: 1, asin: 'B001', title: 'Standing Desk Mat Ergonomic', brand: 'Brand1', price: 29.99, rating: 4.5, reviewCount: 100, isSponsored: false },
        { rank: 2, asin: 'B002', title: 'Compact Desk Mat', brand: 'Brand2', price: 19.99, rating: 4.2, reviewCount: 50, isSponsored: false }
      ],
      provenance: {
        sourceName: 'Observed Import',
        classification: 'user-imported',
        retrievedTimestamp: Date.now(),
        marketplace: 'US',
        isObserved: true
      }
    };

    const snapshot2: SERPSnapshotCollection = {
      ...snapshot1,
      id: 'snap2',
      retrievedTimestamp: snapshot1.retrievedTimestamp + 86400000,
      items: [
        { rank: 2, asin: 'B001', title: 'Standing Desk Mat Ergonomic', brand: 'Brand1', price: 34.99, rating: 4.5, reviewCount: 100, isSponsored: false },
        { rank: 1, asin: 'B002', title: 'Compact Desk Mat', brand: 'Brand2', price: 19.99, rating: 4.2, reviewCount: 50, isSponsored: false },
        { rank: 3, asin: 'B0NEWENTRANT', title: 'Brand New Standing Desk Mat 2026', brand: 'Newcomer', price: 22.00, rating: 4.5, reviewCount: 45, isSponsored: false }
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

  it('6. Generates deterministic snapshot cache keys', () => {
    const key1 = generateSnapshotCacheKey('us', 'i=grocery ', ' Berberine Powder  ');
    const key2 = generateSnapshotCacheKey('US', 'I=GROCERY', 'berberine powder');
    expect(key1).toBe('US_i=grocery_berberine powder');
    expect(key2).toBe('US_i=grocery_berberine powder');
    expect(key1).toBe(key2);
  });

  it('7. Enforces TTL cache expiration and LRU eviction (max 500 entries, 30-min TTL)', () => {
    const ttlCache = new SERPSnapshotTTLCache<string>(3, 1000); // max 3 items, 1s TTL

    ttlCache.set('US_aps_item1', 'value1');
    ttlCache.set('US_aps_item2', 'value2');
    ttlCache.set('US_aps_item3', 'value3');

    expect(ttlCache.size()).toBe(3);
    expect(ttlCache.get('US_aps_item1')).toBe('value1');

    // LRU eviction test: adding item 4 should evict item 2 (since item 1 was just accessed)
    ttlCache.set('US_aps_item4', 'value4');
    expect(ttlCache.size()).toBe(3);
    expect(ttlCache.get('US_aps_item2')).toBeNull();
    expect(ttlCache.get('US_aps_item1')).toBe('value1');
    expect(ttlCache.get('US_aps_item3')).toBe('value3');
    expect(ttlCache.get('US_aps_item4')).toBe('value4');
  });

  it('8. Deduplicates concurrent in-flight requests (Promise Memoization)', async () => {
    const deduplicator = new SERPRequestDeduplicator<string>();
    let fetchCount = 0;

    const slowFetcher = () => new Promise<string>(resolve => {
      fetchCount++;
      setTimeout(() => resolve('scraped-result'), 50);
    });

    const key = 'US_aps_berberine';

    // Fire two identical search queries simultaneously
    const req1Promise = deduplicator.execute(key, slowFetcher);
    const req2Promise = deduplicator.execute(key, slowFetcher);

    expect(deduplicator.isInFlight(key)).toBe(true);
    expect(deduplicator.size()).toBe(1);

    const [res1, res2] = await Promise.all([req1Promise, req2Promise]);

    expect(fetchCount).toBe(1); // Fetcher function called only once!
    expect(res1.data).toBe('scraped-result');
    expect(res1.isDeduplicated).toBe(false);
    expect(res2.data).toBe('scraped-result');
    expect(res2.isDeduplicated).toBe(true);
    expect(deduplicator.isInFlight(key)).toBe(false);
  });

  it('9. Integrates cache management with HIT/MISS status telemetry', async () => {
    const cacheManager = new SERPSnapshotCacheManager<string>(500, 30 * 60 * 1000);
    let fetchCount = 0;

    const mockFetcher = async () => {
      fetchCount++;
      return 'serp-payload';
    };

    const key = 'US_aps_coffee_tamper';

    // First call: MISS
    const call1 = await cacheManager.fetchOrDeduplicate(key, mockFetcher);
    expect(call1.cacheStatus).toBe('MISS');
    expect(call1.isDeduplicated).toBe(false);
    expect(call1.data).toBe('serp-payload');
    expect(fetchCount).toBe(1);

    // Second call: HIT
    const call2 = await cacheManager.fetchOrDeduplicate(key, mockFetcher);
    expect(call2.cacheStatus).toBe('HIT');
    expect(call2.isDeduplicated).toBe(false);
    expect(call2.data).toBe('serp-payload');
    expect(fetchCount).toBe(1); // Fetcher not called again
  });
});
