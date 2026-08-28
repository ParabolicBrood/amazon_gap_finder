import DOMPurify from 'dompurify';

/**
 * Robust text and data sanitization utilities for Amazon Gap Finder.
 * Prevents HTML entity leaks, cross-site injection (XSS), formula injection, and handles abnormal/null data gracefully.
 */

let nodeDOMPurifyInstance: any = null;

/**
 * Parses an HTML string into a Document object using browser-native DOMParser,
 * with a dynamic JSDOM require fallback only when running in pure Node.js environments.
 */
export function parseHtmlDocument(html: string): Document {
  if (typeof window !== "undefined" && typeof DOMParser !== "undefined") {
    return new DOMParser().parseFromString(html, "text/html");
  }
  // Fallback only if running in pure Node environment
  try {
    const getNodeModule = new Function('moduleName', 'return require(moduleName)');
    const { JSDOM } = getNodeModule("jsdom");
    return new JSDOM(html).window.document;
  } catch {
    throw new Error("DOMParser and JSDOM are not available in this environment.");
  }
}

function getPurifier(): any {
  if (typeof window !== "undefined" && typeof (DOMPurify as any).sanitize === "function") {
    return DOMPurify;
  }
  if (!nodeDOMPurifyInstance) {
    try {
      const getNodeModule = new Function('moduleName', 'return require(moduleName)');
      const { JSDOM } = getNodeModule("jsdom");
      const dom = new JSDOM("<!DOCTYPE html>");
      nodeDOMPurifyInstance = (DOMPurify as any)(dom.window);
    } catch {
      return null;
    }
  }
  return nodeDOMPurifyInstance;
}

/**
 * Strips HTML/script tags, decodes common HTML entities, and collapses abnormal whitespace.
 * Ensures user-supplied text from imported CSVs, search inputs, and scraped titles is safe before rendering into the DOM.
 */
export function sanitizeDisplayText(text?: string | null): string {
  if (text === null || text === undefined) return "";
  if (typeof text !== "string") return String(text);

  let cleaned = text;

  // Strip script/style tags and their contents completely first
  cleaned = cleaned.replace(/<script\b[^<]*>([\s\S]*?)<\/script>/gi, " ");
  cleaned = cleaned.replace(/<style\b[^<]*>([\s\S]*?)<\/style>/gi, " ");

  // Use DOMPurify if available in browser DOM environment
  try {
    const purifier = getPurifier();
    if (purifier && typeof purifier.sanitize === "function") {
      cleaned = purifier.sanitize(cleaned, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
    } else {
      cleaned = cleaned.replace(/<[^>]*>/g, " ");
    }
  } catch {
    cleaned = cleaned.replace(/<[^>]*>/g, " ");
  }

  // Decode common HTML entities that might remain as literal strings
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
 * Sanitizes a cell value for CSV export to prevent CSV formula injection vulnerabilities.
 * Prepends a single quote `'` if the string starts with formula triggers (=, +, -, @).
 */
export function sanitizeCsvCell(val: any): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);

  // CSV Injection prevention: prepend single quote if cell starts with formula trigger characters
  if (/^[=+\-@]/.test(str)) {
    str = `'` + str;
  }

  // Escape internal double quotes
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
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
