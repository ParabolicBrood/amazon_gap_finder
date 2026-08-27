/**
 * Robust text and data sanitization utilities for Amazon Gap Finder.
 * Prevents HTML entity leaks, cross-site injection, unescaped tags, and handles abnormal/null data gracefully.
 */

/**
 * Strips HTML tags, decodes common HTML entities, and collapses abnormal whitespace.
 */
export function sanitizeDisplayText(text?: string | null): string {
  if (text === null || text === undefined) return "";
  if (typeof text !== "string") return String(text);

  let cleaned = text;

  // Replace common HTML tags (e.g., <b>, <span>, <div>, <br>, <script>)
  cleaned = cleaned.replace(/<[^>]*>/g, " ");

  // Decode common HTML entities
  cleaned = cleaned
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#x27;/gi, "'")
    .replace(/&#x2F;/gi, "/")
    .replace(/&mdash;/gi, "—")
    .replace(/&ndash;/gi, "–")
    .replace(/&copy;/gi, "©")
    .replace(/&reg;/gi, "®")
    .replace(/&trade;/gi, "™");

  // Remove non-printable control characters except standard whitespace
  cleaned = cleaned.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");

  // Collapse multiple whitespace/newlines into a single space
  cleaned = cleaned.replace(/\s+/g, " ").trim();

  return cleaned;
}

/**
 * Formats a currency value with fallback for null/undefined/NaN.
 */
export function formatCurrency(val?: number | null, fallback = "N/A"): string {
  if (val === null || val === undefined || isNaN(Number(val))) return fallback;
  return `$${Number(val).toFixed(2)}`;
}

/**
 * Formats a number with commas with fallback for null/undefined/NaN.
 */
export function formatNumber(val?: number | null, fallback = "N/A"): string {
  if (val === null || val === undefined || isNaN(Number(val))) return fallback;
  return Number(val).toLocaleString();
}

/**
 * Formats a percentage value with fallback for null/undefined/NaN.
 */
export function formatPercent(val?: number | null, fallback = "N/A"): string {
  if (val === null || val === undefined || isNaN(Number(val))) return fallback;
  return `${Number(val)}%`;
}

/**
 * Checks if a search keyword or title is flagged as invalid or gibberish.
 */
export function isInvalidOrGibberish(keyword?: string | null, linguisticScore?: number | null): boolean {
  if (!keyword || keyword.trim().length === 0) return true;
  if (linguisticScore !== undefined && linguisticScore !== null && linguisticScore < 50) return true;

  const clean = keyword.toLowerCase().trim();

  // Obvious keyboard smash and repeated pattern test
  const keyboardSmashes = ["asdfgh", "asdfasdf", "qwerty", "zxcvbn", "aaaaaa", "bcdfgh", "hjkl;"];
  for (const smash of keyboardSmashes) {
    if (clean.includes(smash)) return true;
  }

  // Repeated 3+ character sequence (e.g., asdfasdfasdf, abcabcabc)
  if (/(\w{3,})\1{2,}/i.test(clean)) return true;

  // 5+ consecutive consonants without vowel
  if (/[bcdfghjklmnpqrstvwxyz]{5,}/i.test(clean)) return true;

  // Too short without vowels
  if (clean.length > 4 && !/[aeiouy]/.test(clean)) return true;

  return false;
}

const INGESTIBLE_TOKENS = [
  "tea", "powder", "extract", "drink mix", "capsule", "capsules", "supplement", "supplements",
  "coffee", "botanical", "botanicals", "electrolyte", "electrolytes", "matcha", "turmeric",
  "creatine", "collagen", "gummy", "gummies", "drops", "tablet", "tablets", "chews",
  "tincture", "tinctures", "herb", "herbal", "drink", "beverage", "protein", "vitamin",
  "vitamins", "berberine", "gluta", "glutathione", "apigenin", "spermidine", "ergothioneine",
  "shilajit", "ashwagandha", "nootropic", "nootropics", "probiotic", "probiotics"
];

const INGESTIBLE_CATEGORIES = [
  "grocery", "food", "health & household", "health & supplements", "hpc", "kitchen & dining"
];

/**
 * Detects whether a query, product title, or category belongs to ingestibles/grocery/supplements.
 */
export function isIngestibleQuery(queryOrTitle?: string | null, category?: string | null): boolean {
  const cleanTitle = (queryOrTitle || "").toLowerCase().trim();
  const cleanCat = (category || "").toLowerCase().trim();

  // Check category match first (excluding general kitchen hardware unless title has food tokens)
  if (cleanCat.includes("grocery") || cleanCat.includes("health & household") || cleanCat.includes("health & supplements")) {
    return true;
  }

  // Token matching on query / title
  for (const token of INGESTIBLE_TOKENS) {
    // Check if token exists as standalone word or token boundary
    const regex = new RegExp(`\\b${token}\\b`, 'i');
    if (regex.test(cleanTitle)) {
      return true;
    }
  }

  return false;
}
