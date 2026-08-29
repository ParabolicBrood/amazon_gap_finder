/**
 * src/services/liveSerpParser.ts
 * Strict Fail-Closed Live Amazon SERP HTML Parser
 * Extracts 100% genuine Page-1 attributes directly from live Amazon HTML markup.
 * Strictly avoids synthetic fallbacks and enforces transparent fail-closed error contracts.
 */

import { ScrapedListing, parseBoughtPastMonth, isGenuineProductListing, getLocalizedBrowserHeaders, getMarketplaceLocalization } from './clientLiveScraper';

export interface LiveSerpResult {
  status: 'SUCCESS' | 'LIVE_SERP_UNAVAILABLE';
  reason?: 'RATE_LIMITED' | 'NETWORK_ERROR' | 'EMPTY_RESULTS';
  listings: ScrapedListing[];
  sourceUrl?: string;
  timestamp?: number;
  error?: string;
}

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Strict HTML Parser extracting genuine Amazon Page-1 listing attributes directly from markup.
 */
export function parseAmazonSerpHtmlStrict(html: string): ScrapedListing[] {
  const listings: ScrapedListing[] = [];
  if (!html || typeof html !== 'string') return listings;

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    let items = doc.querySelectorAll('div[data-component-type="s-search-result"]');
    if (items.length === 0) {
      items = doc.querySelectorAll('[data-asin]:not([data-asin=""])');
    }

    items.forEach(item => {
      const asin = item.getAttribute('data-asin') || '';
      if (!asin || asin.length !== 10 || !/^[A-Z0-9]{10}$/i.test(asin)) return;

      // Real Title: h2 span, a.a-link-normal span, h2 a span, h2 a
      const titleEl = item.querySelector('h2 span, a.a-link-normal span, h2 a span, h2 a, h2');
      const title = titleEl ? titleEl.textContent?.trim() || '' : '';
      if (!title || !isGenuineProductListing(title, asin)) return;

      // Real Price: span.a-price span.a-offscreen
      const priceEl = item.querySelector('span.a-price span.a-offscreen, .a-price .a-offscreen');
      let price = 0;
      if (priceEl && priceEl.textContent) {
        const rawP = priceEl.textContent.replace(/[^0-9.]/g, '');
        price = parseFloat(rawP) || 0;
      }

      // Real Rating: i.a-icon-star-small span.a-icon-alt, span[aria-label*="stars"], .a-icon-alt
      const ratingEl = item.querySelector('i.a-icon-star-small span.a-icon-alt, span[aria-label*="stars"], span[aria-label*="out of 5 stars"], .a-icon-alt');
      let rating = 0;
      if (ratingEl) {
        const text = ratingEl.getAttribute('aria-label') || ratingEl.textContent || '';
        const rMatch = text.match(/([\d.]+)\s*out\s*of/i) || text.match(/([\d.]+)/);
        if (rMatch) rating = parseFloat(rMatch[1]) || 0;
      }

      // Real Review Count: span.a-size-base.s-underline-text, span[aria-label*="ratings"], a[href*="customerReviews"]
      const reviewEl = item.querySelector('span.a-size-base.s-underline-text, span[aria-label*="ratings"], span[aria-label*="reviews"], a[href*="customerReviews"]');
      let reviewCount = 0;
      if (reviewEl) {
        const text = reviewEl.getAttribute('aria-label') || reviewEl.textContent || '';
        reviewCount = parseInt(text.replace(/[^0-9]/g, ''), 10) || 0;
      }

      // Real "X+ bought in past month" badge string: span.a-size-small.social-proofing-faceout-title-text
      let boughtPastMonth = 0;
      const socialProofEl = item.querySelector('span.a-size-small.social-proofing-faceout-title-text, span.social-proofing-faceout-title-text');
      if (socialProofEl && socialProofEl.textContent) {
        boughtPastMonth = parseBoughtPastMonth(socialProofEl.textContent);
      } else {
        const allSpans = item.querySelectorAll('span');
        allSpans.forEach(sp => {
          if (sp.textContent && /bought\s+in\s+past\s+month/i.test(sp.textContent)) {
            const val = parseBoughtPastMonth(sp.textContent);
            if (val > boughtPastMonth) boughtPastMonth = val;
          }
        });
      }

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
    // Node.js Regex HTML parsing fallback
    const blocks: string[] = html.split(/(?=<div[^>]*data-component-type=["']s-search-result["']|<div[^>]*data-asin=["'][A-Z0-9]{10}["'])/gi);

    for (const block of blocks) {
      const asinMatch = /data-asin=["']([A-Z0-9]{10})["']/i.exec(block);
      if (!asinMatch) continue;
      const asin = asinMatch[1];

      // Real Title: h2 span / a.a-link-normal span
      const titleMatch = /<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(block) || /class=["'][^"']*a-link-normal[^"']*["'][^>]*>([\s\S]*?)<\/a>/i.exec(block);
      let title = '';
      if (titleMatch) {
        title = stripTags(titleMatch[1]);
      }
      if (!title || !isGenuineProductListing(title, asin)) continue;

      // Real Price: span.a-price span.a-offscreen
      const priceMatch = /class=["'][^"']*a-price[^"']*["'][\s\S]*?class=["'][^"']*a-offscreen[^"']*["']>([^<]+)<\/span>/i.exec(block)
        || /class=["'][^"']*a-offscreen[^"']*["']>([^<]+)<\/span>/i.exec(block);
      let price = 0;
      if (priceMatch) {
        const rawP = priceMatch[1].replace(/[^0-9.]/g, '');
        price = parseFloat(rawP) || 0;
      }

      // Real Star Rating: i.a-icon-star-small span.a-icon-alt / aria-label
      const ratingMatch = /aria-label=["']([\d.]+)\s*out\s*of\s*5\s*stars["']/i.exec(block)
        || /class=["'][^"']*a-icon-alt[^"']*["']>([\d.]+)\s*out\s*of/i.exec(block);
      let rating = 0;
      if (ratingMatch) {
        rating = parseFloat(ratingMatch[1]) || 0;
      }

      // Real Review Count: span.a-size-base.s-underline-text / ratings
      const reviewMatch = /class=["'][^"']*s-underline-text[^"']*["']>([^<]+)<\/span>/i.exec(block)
        || /aria-label=["']([\d.,]+)\s*ratings["']/i.exec(block)
        || /href=["'][^"']*customerReviews[^"']*["']>([^<]+)<\/a>/i.exec(block);
      let reviewCount = 0;
      if (reviewMatch) {
        reviewCount = parseInt(reviewMatch[1].replace(/[^0-9]/g, ''), 10) || 0;
      }

      // Real "X+ bought in past month" badge string
      let boughtPastMonth = 0;
      const boughtMatch = /social-proofing-faceout-title-text[^>]*>([^<]+)<\/span>/i.exec(block)
        || /([\d.,kK\+]+\s*bought\s+in\s+past\s+month)/i.exec(block);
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
 * Strict fail-closed function for Live Amazon SERP fetch operations.
 */
export async function fetchLiveSerpStrict(
  query: string,
  marketplace = 'US',
  categoryAlias = 'aps'
): Promise<LiveSerpResult> {
  const loc = getMarketplaceLocalization(marketplace);
  const targetUrl = `https://www.${loc.domain}/s?k=${encodeURIComponent(query)}&i=${encodeURIComponent(categoryAlias)}`;

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: getLocalizedBrowserHeaders(loc.marketplace)
    });

    if (response.status === 429 || response.status === 503 || response.status === 403) {
      return {
        status: 'LIVE_SERP_UNAVAILABLE',
        reason: 'RATE_LIMITED',
        listings: [],
        sourceUrl: targetUrl,
        timestamp: Date.now(),
        error: 'Amazon rate-limited the live request.'
      };
    }

    if (!response.ok) {
      return {
        status: 'LIVE_SERP_UNAVAILABLE',
        reason: 'NETWORK_ERROR',
        listings: [],
        sourceUrl: targetUrl,
        timestamp: Date.now(),
        error: `HTTP error ${response.status}`
      };
    }

    const html = await response.text();

    const isBlocked = /validateCaptcha|captcha|robot check|enter the characters you see below/i.test(html);
    if (isBlocked) {
      return {
        status: 'LIVE_SERP_UNAVAILABLE',
        reason: 'RATE_LIMITED',
        listings: [],
        sourceUrl: targetUrl,
        timestamp: Date.now(),
        error: 'Anti-bot challenge detected.'
      };
    }

    const listings = parseAmazonSerpHtmlStrict(html);
    if (listings.length === 0) {
      return {
        status: 'LIVE_SERP_UNAVAILABLE',
        reason: 'EMPTY_RESULTS',
        listings: [],
        sourceUrl: targetUrl,
        timestamp: Date.now(),
        error: 'No search results found.'
      };
    }

    return {
      status: 'SUCCESS',
      listings,
      sourceUrl: targetUrl,
      timestamp: Date.now()
    };
  } catch (err: any) {
    return {
      status: 'LIVE_SERP_UNAVAILABLE',
      reason: 'NETWORK_ERROR',
      listings: [],
      sourceUrl: targetUrl,
      timestamp: Date.now(),
      error: err?.message || 'Network fetch failed.'
    };
  }
}
