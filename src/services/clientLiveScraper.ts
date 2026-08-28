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

export const DEFAULT_BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
  'Sec-Ch-Ua': '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
  'Sec-Ch-Ua-Mobile': '?0',
  'Sec-Ch-Ua-Platform': '"Windows"'
};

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

  // Match pattern like "10K+ bought in past month", "50k+ bought in past month", "800+ bought in past month"
  const match = clean.match(/([\d.,]+\s*[kM]?)\+?\s*bought\s+in\s+past\s+month/i) || clean.match(/([\d.,]+\s*[kM]?)\+?\s*bought/i);
  if (!match) {
    if (!/bought\s+in\s+past\s+month/i.test(clean)) return 0;
    const simpleMatch = clean.match(/([\d.,]+\s*[kM]?)\+?/i);
    if (!simpleMatch) return 0;
    return parseNumMultiplier(simpleMatch[1]);
  }

  return parseNumMultiplier(match[1]);
}

function parseNumMultiplier(raw: string): number {
  const cleanNum = raw.toUpperCase().replace(/\s+/g, '').replace(/,/g, '');
  if (cleanNum.endsWith('K')) {
    const val = parseFloat(cleanNum.replace('K', ''));
    return isNaN(val) ? 0 : Math.round(val * 1000);
  } else if (cleanNum.endsWith('M')) {
    const val = parseFloat(cleanNum.replace('M', ''));
    return isNaN(val) ? 0 : Math.round(val * 1000000);
  }

  const num = parseFloat(cleanNum);
  return isNaN(num) ? 0 : Math.round(num);
}

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Parses raw HTML string or DOM node into ScrapedListing objects.
 */
export function parseAmazonSerpHtml(html: string): ScrapedListing[] {
  const listings: ScrapedListing[] = [];

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    let items = doc.querySelectorAll('div[data-component-type="s-search-result"]');
    if (items.length === 0) {
      items = doc.querySelectorAll('[data-asin]:not([data-asin=""])');
    }

    items.forEach(item => {
      const asin = item.getAttribute('data-asin') || '';
      if (!asin || asin.length !== 10) return;

      // Title: h2 span / h2 a span / h2 a
      const titleEl = item.querySelector('h2 span, h2 a span, h2 a, h2');
      const title = titleEl ? titleEl.textContent?.trim() || '' : '';
      if (!title) return;

      // Price: .a-price .a-offscreen
      const priceEl = item.querySelector('.a-price .a-offscreen');
      let price = 0;
      if (priceEl && priceEl.textContent) {
        const rawP = priceEl.textContent.replace(/[^0-9.]/g, '');
        price = parseFloat(rawP) || 0;
      }

      // Rating: span[aria-label*="stars"] or .a-icon-alt
      const ratingEl = item.querySelector('span[aria-label*="stars"], span[aria-label*="out of 5 stars"], .a-icon-alt');
      let rating = 0;
      if (ratingEl) {
        const text = ratingEl.getAttribute('aria-label') || ratingEl.textContent || '';
        const rMatch = text.match(/([\d.]+)\s*out\s*of/i);
        if (rMatch) rating = parseFloat(rMatch[1]) || 0;
      }

      // Review Count: span.a-size-base.s-underline-text or span[aria-label*="ratings"]
      const reviewEl = item.querySelector('span.a-size-base.s-underline-text, span[aria-label*="ratings"], span[aria-label*="reviews"], a[href*="customerReviews"]');
      let reviewCount = 0;
      if (reviewEl) {
        const text = reviewEl.getAttribute('aria-label') || reviewEl.textContent || '';
        reviewCount = parseInt(text.replace(/[^0-9]/g, ''), 10) || 0;
      }

      // Monthly Velocity: "X+ bought in past month" regex parser
      let boughtPastMonth = 0;
      const allTextNodes = item.querySelectorAll('span, div, p');
      allTextNodes.forEach(tn => {
        if (tn.textContent && /bought\s+in\s+past\s+month/i.test(tn.textContent)) {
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
  } else {
    // Node.js HTML parsing fallback when DOMParser is unavailable
    const asinRegex = /data-asin=["']([A-Z0-9]{10})["']/gi;
    const blocks: string[] = html.split(/(?=<div[^>]*data-component-type=["']s-search-result["']|<div[^>]*data-asin=["'][A-Z0-9]{10}["'])/gi);

    for (const block of blocks) {
      const asinMatch = /data-asin=["']([A-Z0-9]{10})["']/i.exec(block);
      if (!asinMatch) continue;
      const asin = asinMatch[1];

      // Title: h2 span / h2 a span / h2 a
      const titleMatch = /<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(block);
      let title = '';
      if (titleMatch) {
        title = stripTags(titleMatch[1]);
      }
      if (!title) continue;

      // Price: .a-price .a-offscreen
      const priceMatch = /class=["'][^"']*a-price[^"']*["'][\s\S]*?class=["'][^"']*a-offscreen[^"']*["']>([^<]+)<\/span>/i.exec(block)
        || /class=["'][^"']*a-offscreen[^"']*["']>([^<]+)<\/span>/i.exec(block);
      let price = 0;
      if (priceMatch) {
        const rawP = priceMatch[1].replace(/[^0-9.]/g, '');
        price = parseFloat(rawP) || 0;
      }

      // Rating: span[aria-label*="stars"] / .a-icon-alt
      const ratingMatch = /aria-label=["']([\d.]+)\s*out\s*of\s*5\s*stars["']/i.exec(block)
        || /class=["'][^"']*a-icon-alt[^"']*["']>([\d.]+)\s*out\s*of/i.exec(block);
      let rating = 0;
      if (ratingMatch) {
        rating = parseFloat(ratingMatch[1]) || 0;
      }

      // Review Count: span.a-size-base.s-underline-text or span[aria-label*="ratings"]
      const reviewMatch = /class=["'][^"']*s-underline-text[^"']*["']>([^<]+)<\/span>/i.exec(block)
        || /aria-label=["']([\d.,]+)\s*ratings["']/i.exec(block)
        || /href=["'][^"']*customerReviews[^"']*["']>([^<]+)<\/a>/i.exec(block);
      let reviewCount = 0;
      if (reviewMatch) {
        reviewCount = parseInt(reviewMatch[1].replace(/[^0-9]/g, ''), 10) || 0;
      }

      // Monthly Velocity: "X+ bought in past month" regex parser
      let boughtPastMonth = 0;
      const boughtMatch = /([\d.,kK\+]+\s*bought\s+in\s+past\s+month)/i.exec(block);
      if (boughtMatch) {
        boughtPastMonth = parseBoughtPastMonth(boughtMatch[1]);
      }

      const isSponsored = /puis-sponsored-label-text|s-sponsored-label-info-icon|Sponsored/i.test(block);

      const badges: string[] = [];
      const textContent = stripTags(block);
      if (textContent.includes("Amazon's Choice") || textContent.includes("Overall Pick")) badges.push("Amazon's Choice");
      if (textContent.includes("Best Seller")) badges.push("Best Seller");
      if (textContent.includes("Small Business")) badges.push("Small Business");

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
    }
  }

  return listings;
}

/**
 * Executes direct browser live scrape with fallback to `/api/proxy/stream-serp`.
 */
export async function scrapeLiveAmazonSerp(
  query: string,
  marketplace: string = 'US',
  categoryAlias: string = 'aps',
  proxyConfig?: import('../types/settings').ScrapingProxyConfig
): Promise<{
  listings: ScrapedListing[];
  isObservedLive: boolean;
  sourceUrl: string;
  timestamp: number;
  status?: string;
  error?: string;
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

  const reqHeaders: Record<string, string> = { ...DEFAULT_BROWSER_HEADERS };
  if (proxyConfig && proxyConfig.enabled) {
    reqHeaders['x-proxy-config'] = JSON.stringify(proxyConfig);
  }

  try {
    // Attempt direct residential browser fetch with full modern browser headers
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: reqHeaders
    });

    if (response.ok) {
      const html = await response.text();
      const listings = parseAmazonSerpHtml(html);
      if (listings.length > 0) {
        return {
          listings,
          isObservedLive: true,
          sourceUrl: targetUrl,
          timestamp: Date.now()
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
        return {
          listings,
          isObservedLive: true,
          sourceUrl: targetUrl,
          timestamp: Date.now()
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
    timestamp: Date.now(),
    status: '[UNAVAILABLE - PROXY FAILED]',
    error: 'Live SERP scraping unavailable and proxy connection failed.'
  };
}

/**
 * Empty fallback function kept for compatibility if needed.
 * Returns empty listings list when live scraping is unavailable—never fake placeholder data.
 */
export function getFallbackSerpListings(query: string): ScrapedListing[] {
  return [];
}
