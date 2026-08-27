/**
 * src/services/dataSanitizer.ts
 * Centralized Data Sanitizer utility for Amazon Gap Finder.
 * Runs on every data ingestion route (CSV import, Autocomplete BFS, SERP scraper adapter, API payload).
 */

export interface SanitizeNumberOptions {
  fallback?: number;
  allowNegative?: boolean;
  min?: number;
  max?: number;
  roundDecimals?: number;
}

/**
 * Strips invalid non-printable control characters, HTML tags, excess whitespace,
 * and malformed UTF-8 encoding artifacts from keywords and product titles.
 */
export function sanitizeText(text?: string | null): string {
  if (text === null || text === undefined) return "";
  if (typeof text !== "string") return String(text);

  let cleaned = text;

  // Replace null bytes and malformed UTF-8 replacement characters
  cleaned = cleaned.replace(/\uFFFD/g, "").replace(/\x00/g, "");

  // Remove HTML tags (e.g., <b>, <script>, <span>, etc.)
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

  // Remove non-printable control characters except standard whitespace (tab \x09, newline \x0A, carriage return \x0D)
  cleaned = cleaned.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, "");

  // Collapse multiple whitespace/newlines into a single space
  cleaned = cleaned.replace(/\s+/g, " ").trim();

  return cleaned;
}

/**
 * Number Sanitization: Ensures search volumes, review counts, prices, BSR, and fees are finite numbers.
 * Converts NaN, Infinity, -Infinity, undefined, null to fallback.
 * Option to enforce non-negative values and bounds clamping.
 */
export function sanitizeNumber(val: unknown, options: SanitizeNumberOptions = {}): number {
  const {
    fallback = 0,
    allowNegative = false,
    min,
    max,
    roundDecimals
  } = options;

  if (val === null || val === undefined) return fallback;

  let num = typeof val === "number" ? val : parseFloat(String(val).replace(/[^0-9.-]/g, ""));

  if (!Number.isFinite(num)) {
    return fallback;
  }

  if (!allowNegative && num < 0) {
    num = 0;
  }

  if (min !== undefined && num < min) {
    num = min;
  }

  if (max !== undefined && num > max) {
    num = max;
  }

  if (roundDecimals !== undefined && roundDecimals >= 0) {
    const factor = Math.pow(10, roundDecimals);
    num = Math.round(num * factor) / factor;
  }

  return num;
}

/**
 * Outlier Clamping: Flags or clamps statistically impossible metrics
 * (e.g. negative CPC -> 0, conversion rates > 100% -> 100%, net margins > 100% -> 100%).
 */
export function clampOutliers(val: number, metricType: 'cpc' | 'conversionRate' | 'netMargin' | 'rating' | 'percentage'): number {
  const safeVal = sanitizeNumber(val, { allowNegative: false });

  switch (metricType) {
    case 'cpc':
      // CPC cannot be negative, realistic upper bound $1000/click
      return Math.min(1000, safeVal);
    case 'conversionRate':
    case 'netMargin':
    case 'percentage':
      // Percentages cannot exceed 100%
      return Math.min(100, safeVal);
    case 'rating':
      // Amazon star ratings are 0 to 5.0
      return Math.min(5.0, safeVal);
    default:
      return safeVal;
  }
}

/**
 * Currency & Formatting: Normalizes financial metrics cleanly to 2 decimal places
 * and ensures marketplace currency alignment (e.g., USD for US marketplace).
 */
export function normalizeCurrency(val: unknown, currency: string = 'USD', fallback: number = 0): { amount: number; formatted: string; currency: string } {
  const safeAmount = sanitizeNumber(val, { allowNegative: false, fallback, roundDecimals: 2 });

  const currencySymbols: Record<string, string> = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    CAD: 'CA$',
    AUD: 'A$'
  };

  const symbol = currencySymbols[currency.toUpperCase()] || '$';
  const formatted = `${symbol}${safeAmount.toFixed(2)}`;

  return {
    amount: safeAmount,
    formatted,
    currency: currency.toUpperCase()
  };
}

/**
 * Convenience method to sanitize a full keyword/product row object in ingestion pipelines.
 */
export function sanitizeIngestedRow<T extends Record<string, any>>(row: T): T {
  if (!row || typeof row !== 'object') return row;

  const sanitized: Record<string, any> = { ...row };

  for (const key of Object.keys(sanitized)) {
    const val = sanitized[key];
    const keyLower = key.toLowerCase();

    if (keyLower.includes('price') || keyLower.includes('cost') || keyLower.includes('fee') || keyLower.includes('cpc')) {
      sanitized[key] = sanitizeNumber(val, { allowNegative: false, roundDecimals: 2 });
    } else if (keyLower.includes('volume') || keyLower.includes('reviews') || keyLower.includes('count') || keyLower.includes('rank') || keyLower.includes('sfr')) {
      sanitized[key] = sanitizeNumber(val, { allowNegative: false, roundDecimals: 0 });
    } else if (keyLower.includes('margin') || keyLower.includes('rate') || keyLower.includes('percent')) {
      sanitized[key] = clampOutliers(sanitizeNumber(val), 'percentage');
    } else if (typeof val === 'string') {
      sanitized[key] = sanitizeText(val);
    } else if (typeof val === 'number') {
      sanitized[key] = sanitizeNumber(val, { allowNegative: true });
    }
  }

  return sanitized as T;
}
