/**
 * src/services/clientLiveScraper.ts
 * Client-Side Residential IP Live Scraper
 * Extracts complete Page 1 listings directly from the browser to avoid server IP bans.
 */

export interface MarketplaceLocalization {
  marketplace: string;
  domain: string;
  countryCode: string;       // e.g., 'US', 'GB', 'DE', 'CA'
  defaultZipCode: string;     // e.g., '10001' (US), 'SW1A 1AA' (UK), '10115' (DE), 'M5V 2T6' (CA)
  currency: string;          // 'USD', 'GBP', 'EUR', 'CAD'
  languageHeader: string;    // 'en-US,en;q=0.9', 'en-GB,en;q=0.9', 'de-DE,de;q=0.9', 'en-CA,en;q=0.9'
  mid: string;               // Amazon Marketplace ID (e.g., 'ATVPDKIKX0DER')
  completionHost: string;    // 'completion.amazon.com', etc.
}

export const MARKETPLACE_LOCALIZATIONS: Record<string, MarketplaceLocalization> = {
  US: {
    marketplace: 'US',
    domain: 'amazon.com',
    countryCode: 'US',
    defaultZipCode: '10001',
    currency: 'USD',
    languageHeader: 'en-US,en;q=0.9',
    mid: 'ATVPDKIKX0DER',
    completionHost: 'completion.amazon.com'
  },
  UK: {
    marketplace: 'UK',
    domain: 'amazon.co.uk',
    countryCode: 'GB',
    defaultZipCode: 'SW1A 1AA',
    currency: 'GBP',
    languageHeader: 'en-GB,en;q=0.9',
    mid: 'A1F83G8C2ARO7P',
    completionHost: 'completion.amazon.co.uk'
  },
  DE: {
    marketplace: 'DE',
    domain: 'amazon.de',
    countryCode: 'DE',
    defaultZipCode: '10115',
    currency: 'EUR',
    languageHeader: 'de-DE,de;q=0.9',
    mid: 'A1PA6795UKMFR9',
    completionHost: 'completion.amazon.de'
  },
  CA: {
    marketplace: 'CA',
    domain: 'amazon.ca',
    countryCode: 'CA',
    defaultZipCode: 'M5V 2T6',
    currency: 'CAD',
    languageHeader: 'en-CA,en;q=0.9',
    mid: 'A2EUQ1WTGCTBG2',
    completionHost: 'completion.amazon.ca'
  }
};

export function getMarketplaceLocalization(marketplace?: string): MarketplaceLocalization {
  if (!marketplace || typeof marketplace !== 'string') return MARKETPLACE_LOCALIZATIONS.US;
  // Security input sanitization: restrict parameter length and neutralize special character injection
  const cleaned = marketplace.replace(/[^a-zA-Z0-9.-]/g, '').toUpperCase().trim();
  if (!cleaned || cleaned.length > 100) return MARKETPLACE_LOCALIZATIONS.US;

  if (MARKETPLACE_LOCALIZATIONS[cleaned]) {
    return MARKETPLACE_LOCALIZATIONS[cleaned];
  }
  if (cleaned === 'GB' || cleaned === 'UK' || cleaned === 'CO.UK' || cleaned.includes('AMAZON.CO.UK')) {
    return MARKETPLACE_LOCALIZATIONS.UK;
  }
  if (cleaned === 'DE' || cleaned.includes('AMAZON.DE')) {
    return MARKETPLACE_LOCALIZATIONS.DE;
  }
  if (cleaned === 'CA' || cleaned.includes('AMAZON.CA')) {
    return MARKETPLACE_LOCALIZATIONS.CA;
  }
  return MARKETPLACE_LOCALIZATIONS.US;
}

export function getLocalizedBrowserHeaders(marketplace: string = 'US', customHeaders?: Record<string, string>): Record<string, string> {
  const loc = getMarketplaceLocalization(marketplace);
  const primaryLang = loc.languageHeader.split(',')[0].replace('-', '_');
  return {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': loc.languageHeader,
    'Sec-Ch-Ua': '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
    'Sec-Ch-Ua-Mobile': '?0',
    'Sec-Ch-Ua-Platform': '"Windows"',
    'Cookie': `i18n-prefs=${loc.currency}; lc-main=${primaryLang}; zip-code=${loc.defaultZipCode}`,
    ...customHeaders
  };
}

export function isGenuineProductListing(title: string, asin?: string): boolean {
  if (!title || title.trim().length < 5) return false;
  if (asin && (asin.length !== 10 || !/^[A-Z0-9]{10}$/i.test(asin))) return false;

  const lower = title.toLowerCase().trim();
  const NON_GENUINE_PATTERNS = [
    "showing results",
    "showing",
    "departments",
    "more results",
    "need help?",
    "search results for",
    "results for",
    "results"
  ];

  for (const pattern of NON_GENUINE_PATTERNS) {
    if (lower === pattern || lower.startsWith(pattern + " ") || lower.endsWith(" " + pattern)) {
      return false;
    }
  }

  return true;
}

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
  category?: string;
  listingAgeYears?: number;
  hasAplusContent?: boolean;
  hasVideo?: boolean;
  variationCount?: number;
  sellerRatingPct?: number;
}

export const ALLOWED_AMAZON_DOMAINS = new Set(Object.values(MARKETPLACE_LOCALIZATIONS).map(m => m.domain));

export const DEFAULT_BROWSER_HEADERS = getLocalizedBrowserHeaders('US');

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
      if (!title || !isGenuineProductListing(title, asin)) return;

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
      if (!title || !isGenuineProductListing(title, asin)) continue;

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
  categoryAlias: string = 'aps'
): Promise<{
  listings: ScrapedListing[];
  isObservedLive: boolean;
  sourceUrl: string;
  timestamp: number;
  status?: string;
  error?: string;
}> {
  // Security SSRF / Domain Whitelist: Validate marketplace identifier belongs to supported Amazon marketplaces
  if (marketplace && typeof marketplace === 'string') {
    const cleaned = marketplace.replace(/[^a-zA-Z0-9.-]/g, '').toUpperCase().trim();
    const loc = getMarketplaceLocalization(marketplace);
    const isSupported = Boolean(
      MARKETPLACE_LOCALIZATIONS[cleaned] ||
      (loc && ALLOWED_AMAZON_DOMAINS.has(loc.domain) && (
        cleaned === loc.marketplace ||
        cleaned === loc.countryCode ||
        cleaned.includes(loc.domain.toUpperCase())
      ))
    );
    if (!isSupported) {
      return {
        listings: [],
        isObservedLive: false,
        sourceUrl: '',
        timestamp: Date.now(),
        status: '[UNAUTHORIZED_DOMAIN]',
        error: 'Target domain is restricted to official Amazon marketplaces.'
      };
    }
  }

  const loc = getMarketplaceLocalization(marketplace);

  if (!loc || !ALLOWED_AMAZON_DOMAINS.has(loc.domain)) {
    return {
      listings: [],
      isObservedLive: false,
      sourceUrl: '',
      timestamp: Date.now(),
      status: '[UNAUTHORIZED_DOMAIN]',
      error: 'Target domain is restricted to official Amazon marketplaces.'
    };
  }

  const targetUrl = `https://www.${loc.domain}/s?k=${encodeURIComponent(query)}&i=${encodeURIComponent(categoryAlias)}`;

  try {
    // Attempt direct residential browser fetch with localized headers
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: getLocalizedBrowserHeaders(loc.marketplace)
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
