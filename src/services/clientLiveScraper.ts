/**
 * src/services/clientLiveScraper.ts
 * Client-Side Residential IP Live Scraper
 * Extracts complete Page 1 listings directly from the browser to avoid server IP bans.
 */

export interface ScrapedListing {
  asin: string;
  title: string;
  price: number;
  rating: number;
  reviewCount: number;
  boughtPastMonth: number; // OBSERVED from badge string
  isSponsored: boolean;
  badges: string[]; // "Amazon's Choice", "Best Seller", "Overall Pick", "Small Business"
  bsr?: number;
  seller?: string;
  brand?: string;
  listingAgeYears?: number;
  hasAplusContent?: boolean;
  hasVideo?: boolean;
  variationCount?: number;
  sellerRatingPct?: number;
}

/**
 * Parses exact social proof badge strings into integer values:
 * - "50+ bought in past month" -> 50
 * - "400+ bought in past month" -> 400
 * - "1K+ bought in past month" -> 1000
 * - "10K+ bought in past month" -> 10000
 * - Missing badge -> 0 (OBSERVED: no badge = no observed data)
 */
export function parseBoughtPastMonth(text: string | null | undefined): number {
  if (!text) return 0;
  const clean = text.trim();

  // Regex for "X+ bought in past month" or "X bought in past month"
  const match = clean.match(/([\d.]+\s*[kM]?)\+?\s*bought\s+in\s+past\s+month/i) || clean.match(/([\d.]+\s*[kM]?)\+?/i);
  if (!match) return 0;

  const rawNum = match[1].toUpperCase().replace(/\s+/g, '');
  if (rawNum.endsWith('K')) {
    const val = parseFloat(rawNum.replace('K', ''));
    return isNaN(val) ? 0 : Math.round(val * 1000);
  } else if (rawNum.endsWith('M')) {
    const val = parseFloat(rawNum.replace('M', ''));
    return isNaN(val) ? 0 : Math.round(val * 1000000);
  }

  const num = parseInt(rawNum.replace(/,/g, ''), 10);
  return isNaN(num) ? 0 : num;
}

/**
 * Parses raw HTML string or DOM node into ScrapedListing objects.
 */
export function parseAmazonSerpHtml(html: string): ScrapedListing[] {
  const listings: ScrapedListing[] = [];

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const items = doc.querySelectorAll('[data-asin]:not([data-asin=""])');

    items.forEach(item => {
      const asin = item.getAttribute('data-asin') || '';
      if (!asin || asin.length !== 10) return;

      // Title
      const titleEl = item.querySelector('h2 a span, h2 span, h2 a');
      const title = titleEl ? titleEl.textContent?.trim() || '' : '';
      if (!title) return;

      // Price
      const priceEl = item.querySelector('.a-price .a-offscreen');
      let price = 0;
      if (priceEl && priceEl.textContent) {
        const rawP = priceEl.textContent.replace(/[^0-9.]/g, '');
        price = parseFloat(rawP) || 0;
      }

      // Rating
      const ratingEl = item.querySelector('.a-icon-alt');
      let rating = 0;
      if (ratingEl && ratingEl.textContent) {
        const rMatch = ratingEl.textContent.match(/([\d.]+)\s*out\s*of/i);
        if (rMatch) rating = parseFloat(rMatch[1]) || 0;
      }

      // Review Count
      const reviewEl = item.querySelector('a[href*="customerReviews"], span.a-size-base.s-underline-text');
      let reviewCount = 0;
      if (reviewEl && reviewEl.textContent) {
        reviewCount = parseInt(reviewEl.textContent.replace(/[^0-9]/g, ''), 10) || 0;
      }

      // Bought Past Month
      const boughtEl = item.querySelector('.a-row.a-size-base .a-size-base, span.a-note, .a-badge-label');
      let boughtPastMonth = 0;
      const allTextNodes = item.querySelectorAll('span, div');
      allTextNodes.forEach(tn => {
        if (tn.textContent && tn.textContent.includes('bought in past month')) {
          const val = parseBoughtPastMonth(tn.textContent);
          if (val > boughtPastMonth) boughtPastMonth = val;
        }
      });

      // Sponsored
      const isSponsored = Boolean(
        item.querySelector('.AdHolder, .puis-sponsored-label-text, .s-sponsored-label-info-icon') ||
        item.textContent?.includes('Sponsored')
      );

      // Badges
      const badges: string[] = [];
      const itemText = item.textContent || '';
      if (itemText.includes("Amazon's Choice") || itemText.includes("Overall Pick")) badges.push("Amazon's Choice");
      if (itemText.includes("Best Seller")) badges.push("Best Seller");
      if (itemText.includes("Small Business")) badges.push("Small Business");

      // Brand extraction heuristic from title (first word or before hyphen/colon)
      const brand = title.split(/\s+|-|:|\|/)[0] || 'Generic';

      listings.push({
        asin,
        title,
        price,
        rating,
        reviewCount,
        boughtPastMonth,
        isSponsored,
        badges,
        brand
      });
    });
  }

  return listings;
}

/**
 * Extracts Amazon's live "Showing results for..." or "Did you mean..." spell correction from SERP HTML.
 */
export function extractAmazonSpellCorrection(html: string): string | null {
  if (!html) return null;

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    const spellEl = doc.querySelector('.s-spell-check-link, #spell-check-link, a[href*="/s?k="].a-link-normal.a-text-bold');
    if (spellEl && spellEl.textContent) {
      const txt = spellEl.textContent.trim();
      if (txt) return txt;
    }

    const textNodes = doc.querySelectorAll('span, div, a, p');
    for (const node of textNodes) {
      const txt = node.textContent?.trim() || '';
      if (/showing\s+results\s+for/i.test(txt) || /did\s+you\s+mean/i.test(txt)) {
        const match = txt.match(/(?:showing\s+results\s+for|did\s+you\s+mean)\s+["'‘`“]?([^"'’`”<>\n]+)/i);
        if (match && match[1]) {
          return match[1].trim();
        }
      }
    }
  }

  const match = html.match(/(?:showing\s+results\s+for|did\s+you\s+mean)\s+["'‘`“]?([^"'’`”<>\n]+)/i);
  if (match && match[1]) {
    const cleanMatch = match[1].replace(/<[^>]*>/g, '').trim();
    if (cleanMatch) return cleanMatch;
  }

  return null;
}

/**
 * Executes direct browser live scrape with fallback to `/api/proxy/stream-serp`.
 */
export async function scrapeLiveAmazonSerp(
  query: string,
  marketplace: string = 'US',
  categoryAlias: string = 'aps'
): Promise<{
  listings: ScrapedListing[];
  isObservedLive: boolean;
  sourceUrl: string;
  timestamp: number;
  spellCorrection?: string | null;
}> {
  const tldMap: Record<string, string> = {
    US: 'com',
    UK: 'co.uk',
    DE: 'de',
    CA: 'ca',
    JP: 'co.jp'
  };
  const tld = tldMap[marketplace] || 'com';
  const targetUrl = `https://www.amazon.${tld}/s?k=${encodeURIComponent(query)}&i=${encodeURIComponent(categoryAlias)}`;

  try {
    // Attempt direct residential browser fetch
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    });

    if (response.ok) {
      const html = await response.text();
      const listings = parseAmazonSerpHtml(html);
      if (listings.length > 0) {
        const spellCorrection = extractAmazonSpellCorrection(html);
        return {
          listings,
          isObservedLive: true,
          sourceUrl: targetUrl,
          timestamp: Date.now(),
          spellCorrection
        };
      }
    }
  } catch (err) {
    // Direct fetch blocked by CORS or network rule - fall through to CORS Proxy
  }

  // CORS Proxy Fallback
  try {
    const proxyUrl = `/api/proxy/stream-serp?url=${encodeURIComponent(targetUrl)}`;
    const proxyRes = await fetch(proxyUrl);
    if (proxyRes.ok) {
      const html = await proxyRes.text();
      const listings = parseAmazonSerpHtml(html);
      if (listings.length > 0) {
        const spellCorrection = extractAmazonSpellCorrection(html);
        return {
          listings,
          isObservedLive: true,
          sourceUrl: targetUrl,
          timestamp: Date.now(),
          spellCorrection
        };
      }
    }
  } catch (proxyErr) {
    // Proxy fallback failed or offline environment
  }

  return {
    listings: [],
    isObservedLive: false,
    sourceUrl: targetUrl,
    timestamp: Date.now()
  };
}
