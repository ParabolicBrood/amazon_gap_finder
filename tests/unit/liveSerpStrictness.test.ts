import { describe, it, expect, vi } from 'vitest';
import { DemoFixtureSERPProvider, LicensedApiSERPProvider } from '../../src/services/serpSnapshotEngine';
import { fetchLiveSerpStrict, parseAmazonSerpHtmlStrict } from '../../src/services/liveSerpParser';
import { scrapeLiveAmazonSerp } from '../../src/services/clientLiveScraper';
import { generateMarketplaceProductResults } from '../../src/services/blueOceanMethodEngine';

describe('Zero-Tolerance Live Data Boundaries & Live SERP Strictness', () => {
  it('1. Asserts serpSnapshotEngine NEVER outputs placeholder brands like ApexCraft or CoreGear', async () => {
    const demoProvider = new DemoFixtureSERPProvider();
    const snapshot = await demoProvider.fetchSnapshot('berberine powder', 'US');

    expect(snapshot.items).toEqual([]);

    const forbiddenBrands = [
      'ApexCraft', 'CoreGear', 'NutraPure', 'PeakForm',
      'Zenith Labs', 'NatureWell', 'HomeBasics', 'OmniGear', 'PrimeChoice'
    ];

    snapshot.items.forEach(item => {
      forbiddenBrands.forEach(brand => {
        expect(item.brand).not.toContain(brand);
        expect(item.title).not.toContain(brand);
      });
    });

    const marketResults = generateMarketplaceProductResults('berberine powder');
    expect(marketResults).toEqual([]);
  });

  it('2. Asserts when network fails or is rate-limited, returns LIVE_SERP_UNAVAILABLE with empty listings', async () => {
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockRejectedValue(new Error('Network connectivity failure'));

    try {
      const res = await fetchLiveSerpStrict('berberine powder', 'US');
      expect(res.status).toBe('LIVE_SERP_UNAVAILABLE');
      expect(res.listings).toEqual([]);
      expect(res.reason).toBe('NETWORK_ERROR');

      const clientScrapeRes = await scrapeLiveAmazonSerp('berberine powder', 'US');
      expect(clientScrapeRes.status).toBe('LIVE_SERP_UNAVAILABLE');
      expect(clientScrapeRes.listings).toEqual([]);
      expect(clientScrapeRes.reason).toBe('RATE_LIMITED');
      expect(clientScrapeRes.error).toContain('Live Amazon SERP data currently unavailable for this keyword');
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('3. Asserts valid Amazon HTML fixture extracts 100% genuine titles, ASINs, review counts, ratings, prices, and bought-past-month badges', () => {
    const mockAmazonHtml = `
      <div data-component-type="s-search-result" data-asin="B09ABC1234">
        <h2>
          <a class="a-link-normal" href="#">
            <span>Genuine Berberine HCl Supplement Powder 100g - High Purity</span>
          </a>
        </h2>
        <span class="a-price">
          <span class="a-offscreen">$29.99</span>
        </span>
        <i class="a-icon-star-small">
          <span class="a-icon-alt">4.7 out of 5 stars</span>
        </i>
        <span class="a-size-base s-underline-text">1,420</span>
        <span class="a-size-small social-proofing-faceout-title-text">800+ bought in past month</span>
      </div>
    `;

    const listings = parseAmazonSerpHtmlStrict(mockAmazonHtml);
    expect(listings.length).toBe(1);
    const listing = listings[0];

    expect(listing.asin).toBe('B09ABC1234');
    expect(listing.title).toBe('Genuine Berberine HCl Supplement Powder 100g - High Purity');
    expect(listing.price).toBe(29.99);
    expect(listing.rating).toBe(4.7);
    expect(listing.reviewCount).toBe(1420);
    expect(listing.boughtPastMonth).toBe(800);
  });
});
