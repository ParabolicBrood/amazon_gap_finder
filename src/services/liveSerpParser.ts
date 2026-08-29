/**
 * src/services/liveSerpParser.ts
 * Resilient Multi-Selector Live Amazon SERP HTML Parser & Schema Integrity Gatekeeper.
 * Ensures zero NaN / undefined metrics and validates layout schema before feeding scorecard engine.
 */

import { ScrapedListing, isGenuineProductListing, parseBoughtPastMonth } from './clientLiveScraper';
import { parseHtml, sanitizeDisplayText } from '../utils/sanitizeText';

export interface LiveSerpParseResult {
  status: 'OK' | 'PARSER_SCHEMA_MISMATCH';
  message?: string;
  listings: ScrapedListing[];
  validCount: number;
  totalParsed: number;
  validityRatio: number;
}

/**
 * Extracts a product title using resilient multi-variant selectors.
 * Selectors tried in priority order:
 * 1. h2 a span
 * 2. a.a-link-normal.s-line-clamp-2 span
 * 3. h2.a-size-mini span
 * 4. Fallbacks (h2 span, h2 a, h2, a.a-link-normal span)
 */
function extractTitle(item: Element): string {
  const SELECTORS = [
    'h2 a span',
    'a.a-link-normal.s-line-clamp-2 span',
    'h2.a-size-mini span',
    'h2 span',
    'h2 a',
    'h2',
    'a.a-link-normal.s-line-clamp-2',
    'span.a-text-normal'
  ];

  for (const selector of SELECTORS) {
    const el = item.querySelector(selector);
    if (el && el.textContent) {
      const cleaned = sanitizeDisplayText(el.textContent);
      if (cleaned.length >= 3) {
        return cleaned;
      }
    }
  }

  return '';
}

/**
 * Extracts product price using resilient multi-variant selectors.
 * Selectors tried in priority order:
 * 1. span.a-price span.a-offscreen
 * 2. span.a-price-whole
 * 3. Fallbacks (.a-price .a-offscreen, .a-price-whole)
 */
function extractPrice(item: Element): number {
  const offscreenEl = item.querySelector('span.a-price span.a-offscreen, .a-price .a-offscreen');
  if (offscreenEl && offscreenEl.textContent) {
    const rawText = offscreenEl.textContent.replace(/[^0-9.]/g, '');
    const priceNum = parseFloat(rawText);
    if (!isNaN(priceNum) && isFinite(priceNum) && priceNum > 0) {
      return Math.round(priceNum * 100) / 100;
    }
  }

  const priceWholeEl = item.querySelector('span.a-price-whole, .a-price-whole');
  if (priceWholeEl && priceWholeEl.textContent) {
    const rawWhole = priceWholeEl.textContent.replace(/[^0-9]/g, '');
    const fractionEl = item.querySelector('span.a-price-fraction, .a-price-fraction');
    let rawFraction = '';
    if (fractionEl && fractionEl.textContent) {
      rawFraction = fractionEl.textContent.replace(/[^0-9]/g, '');
    }

    const combinedStr = rawFraction ? `${rawWhole}.${rawFraction}` : rawWhole;
    const priceNum = parseFloat(combinedStr);
    if (!isNaN(priceNum) && isFinite(priceNum) && priceNum > 0) {
      return Math.round(priceNum * 100) / 100;
    }
  }

  return 0;
}

/**
 * Extracts star rating using resilient multi-variant selectors.
 * Selectors tried in priority order:
 * 1. i.a-icon-star-small span.a-icon-alt
 * 2. span[aria-label*="out of 5 stars"]
 * 3. Fallbacks (span[aria-label*="stars"], .a-icon-alt, i.a-icon-star span.a-icon-alt)
 */
function extractRating(item: Element): number {
  const SELECTORS = [
    'i.a-icon-star-small span.a-icon-alt',
    'span[aria-label*="out of 5 stars"]',
    'span[aria-label*="stars"]',
    '.a-icon-alt',
    'i.a-icon-star span.a-icon-alt'
  ];

  for (const selector of SELECTORS) {
    const el = item.querySelector(selector);
    if (!el) continue;

    const text = el.getAttribute('aria-label') || el.textContent || '';
    if (!text) continue;

    const match = text.match(/([\d.]+)\s*out\s*of/i) || text.match(/([\d.]+)\s*stars?/i);
    if (match) {
      const val = parseFloat(match[1]);
      if (!isNaN(val) && val >= 0 && val <= 5) {
        return Math.round(val * 10) / 10;
      }
    }
  }

  return 0;
}

/**
 * Extracts review count using resilient multi-variant selectors.
 * Selectors tried in priority order:
 * 1. span.a-size-base.s-underline-text
 * 2. span[aria-label*="ratings"]
 * 3. Fallbacks (span[aria-label*="reviews"], a[href*="customerReviews"])
 */
function extractReviewCount(item: Element): number {
  const SELECTORS = [
    'span.a-size-base.s-underline-text',
    'span[aria-label*="ratings"]',
    'span[aria-label*="reviews"]',
    'a[href*="customerReviews"]'
  ];

  for (const selector of SELECTORS) {
    const el = item.querySelector(selector);
    if (!el) continue;

    const text = el.getAttribute('aria-label') || el.textContent || '';
    if (!text) continue;

    const cleanDigits = text.replace(/[^0-9]/g, '');
    if (cleanDigits) {
      const count = parseInt(cleanDigits, 10);
      if (!isNaN(count) && isFinite(count) && count >= 0) {
        return count;
      }
    }
  }

  return 0;
}

/**
 * Extracts purchase velocity ("X+ bought in past month") using resilient multi-variant selectors.
 * Selectors tried in priority order:
 * 1. span.a-size-small.social-proofing-faceout-title-text
 * 2. span.a-text-bold containing "bought in past month"
 * 3. Any element containing "bought in past month"
 */
function extractBoughtPastMonth(item: Element): number {
  const faceoutEl = item.querySelector('span.a-size-small.social-proofing-faceout-title-text');
  if (faceoutEl && faceoutEl.textContent) {
    const count = parseBoughtPastMonth(faceoutEl.textContent);
    if (count > 0) return count;
  }

  const boldEls = item.querySelectorAll('span.a-text-bold');
  for (const el of Array.from(boldEls)) {
    if (el.textContent && /bought\s+in\s+past\s+month/i.test(el.textContent)) {
      const count = parseBoughtPastMonth(el.textContent);
      if (count > 0) return count;
    }
  }

  const allTextNodes = item.querySelectorAll('span, div, p');
  let maxBought = 0;
  for (const node of Array.from(allTextNodes)) {
    if (node.textContent && /bought\s+in\s+past\s+month/i.test(node.textContent)) {
      const count = parseBoughtPastMonth(node.textContent);
      if (count > maxBought) maxBought = count;
    }
  }

  return maxBought;
}

/**
 * Parses raw HTML string into ScrapedListing objects with resilient multi-selectors.
 * Guarantees no NaN, null, or undefined values are emitted.
 */
export function parseAmazonSerpHtml(html: string): ScrapedListing[] {
  if (!html || !html.trim()) return [];

  const doc = parseHtml(html);
  const candidateElements = doc.querySelectorAll('div[data-component-type="s-search-result"], [data-asin]:not([data-asin=""])');
  const listings: ScrapedListing[] = [];

  candidateElements.forEach(item => {
    const asin = item.getAttribute('data-asin')?.trim() || '';
    if (!asin || asin.length !== 10 || !/^[A-Z0-9]{10}$/i.test(asin)) return;

    const title = extractTitle(item);
    if (!title || !isGenuineProductListing(title, asin)) return;

    const price = extractPrice(item);
    const rating = extractRating(item);
    const reviewCount = extractReviewCount(item);
    const boughtPastMonth = extractBoughtPastMonth(item);

    const itemText = item.textContent || '';
    const isSponsored = Boolean(
      item.querySelector('.AdHolder, .puis-sponsored-label-text, .s-sponsored-label-info-icon') ||
      itemText.includes('Sponsored')
    );

    const badges: string[] = [];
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

  return listings;
}

/**
 * Live Data Integrity Gatekeeper.
 * Validates parsed listings against strict structural thresholds:
 * 1. Requires that at least 80% of parsed Page-1 candidate listings contain valid, non-empty title, 10-char ASIN, and price > 0.
 * 2. Requires at least 5 valid products parsed per 200 OK page.
 * If thresholds are not met, returns PARSER_SCHEMA_MISMATCH to protect downstream scorecard engines.
 */
export function parseLiveSerpWithGatekeeper(html: string): LiveSerpParseResult {
  if (!html || !html.trim()) {
    return {
      status: 'PARSER_SCHEMA_MISMATCH',
      message: 'Amazon served an unrecognized layout variant. Metric extraction aborted to maintain 100% data fidelity.',
      listings: [],
      validCount: 0,
      totalParsed: 0,
      validityRatio: 0
    };
  }

  const doc = parseHtml(html);
  const candidateElements = Array.from(
    doc.querySelectorAll('div[data-component-type="s-search-result"], [data-asin]:not([data-asin=""])')
  );

  const totalParsed = candidateElements.length;
  const validListings: ScrapedListing[] = [];

  candidateElements.forEach(item => {
    const asin = item.getAttribute('data-asin')?.trim() || '';
    if (!asin || asin.length !== 10 || !/^[A-Z0-9]{10}$/i.test(asin)) return;

    const title = extractTitle(item);
    if (!title || !isGenuineProductListing(title, asin)) return;

    const price = extractPrice(item);
    if (price <= 0 || isNaN(price)) return; // Require valid positive price for gatekeeper validity

    const rating = extractRating(item);
    const reviewCount = extractReviewCount(item);
    const boughtPastMonth = extractBoughtPastMonth(item);

    const itemText = item.textContent || '';
    const isSponsored = Boolean(
      item.querySelector('.AdHolder, .puis-sponsored-label-text, .s-sponsored-label-info-icon') ||
      itemText.includes('Sponsored')
    );

    const badges: string[] = [];
    if (itemText.includes("Amazon's Choice") || itemText.includes("Overall Pick")) badges.push("Amazon's Choice");
    if (itemText.includes("Best Seller")) badges.push("Best Seller");
    if (itemText.includes("Small Business")) badges.push("Small Business");

    const brand = title.split(/\s+|-|:|\|/)[0] || 'Generic';

    validListings.push({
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

  const validCount = validListings.length;
  const validityRatio = totalParsed > 0 ? validCount / totalParsed : 0;

  if (validCount < 5 || validityRatio < 0.8) {
    return {
      status: 'PARSER_SCHEMA_MISMATCH',
      message: 'Amazon served an unrecognized layout variant. Metric extraction aborted to maintain 100% data fidelity.',
      listings: [],
      validCount,
      totalParsed,
      validityRatio
    };
  }

  return {
    status: 'OK',
    listings: validListings,
    validCount,
    totalParsed,
    validityRatio
  };
}
