/**
 * src/services/amazonScraperService.ts
 * Resilient 24/7 Live Amazon Scraping Pipeline
 * Rotating Browser Fingerprints, Adaptive Token-Bucket Pacing, & Live Autocomplete Streamer
 */

import { getMarketplaceLocalization } from "./clientLiveScraper";

export interface BrowserFingerprint {
  userAgent: string;
  secChUa: string;
  secChUaMobile: string;
  secChUaPlatform: string;
  accept: string;
  acceptLanguage: string;
  secFetchDest: string;
  secFetchMode: string;
  secFetchSite: string;
}

export const MODERN_DESKTOP_FINGERPRINTS: BrowserFingerprint[] = [
  {
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
    secChUa: '"Google Chrome";v="125", "Chromium";v="125", "Not.A/Brand";v="24"',
    secChUaMobile: "?0",
    secChUaPlatform: '"Windows"',
    accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    acceptLanguage: "en-US,en;q=0.9",
    secFetchDest: "document",
    secFetchMode: "navigate",
    secFetchSite: "none"
  },
  {
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
    secChUa: '"Google Chrome";v="125", "Chromium";v="125", "Not.A/Brand";v="24"',
    secChUaMobile: "?0",
    secChUaPlatform: '"macOS"',
    accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    acceptLanguage: "en-US,en;q=0.9",
    secFetchDest: "document",
    secFetchMode: "navigate",
    secFetchSite: "same-origin"
  },
  {
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 Edg/125.0.0.0",
    secChUa: '"Microsoft Edge";v="125", "Chromium";v="125", "Not.A/Brand";v="24"',
    secChUaMobile: "?0",
    secChUaPlatform: '"Windows"',
    accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    acceptLanguage: "en-US,en;q=0.9",
    secFetchDest: "document",
    secFetchMode: "navigate",
    secFetchSite: "none"
  },
  {
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4.1 Safari/605.1.15",
    secChUa: '"Not_A Brand";v="8", "Chromium";v="120", "Safari";v="17"',
    secChUaMobile: "?0",
    secChUaPlatform: '"macOS"',
    accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    acceptLanguage: "en-US,en;q=0.9",
    secFetchDest: "document",
    secFetchMode: "navigate",
    secFetchSite: "none"
  },
  {
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.0.0",
    secChUa: '"Microsoft Edge";v="124", "Chromium";v="124", "Not-A.Brand";v="99"',
    secChUaMobile: "?0",
    secChUaPlatform: '"macOS"',
    accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    acceptLanguage: "en-US,en;q=0.9",
    secFetchDest: "document",
    secFetchMode: "navigate",
    secFetchSite: "same-origin"
  }
];

export function getRandomFingerprint(): BrowserFingerprint {
  const index = Math.floor(Math.random() * MODERN_DESKTOP_FINGERPRINTS.length);
  return MODERN_DESKTOP_FINGERPRINTS[index];
}

export function getRotatingBrowserHeaders(
  marketplace: string = "US",
  mode: "document" | "api" = "document",
  customHeaders?: Record<string, string>
): Record<string, string> {
  const fp = getRandomFingerprint();
  const loc = getMarketplaceLocalization(marketplace);
  const primaryLang = loc.languageHeader.split(",")[0].replace("-", "_");

  const headers: Record<string, string> = {
    "user-agent": fp.userAgent,
    "accept-language": loc.languageHeader || "en-US,en;q=0.9",
    "sec-ch-ua": fp.secChUa,
    "sec-ch-ua-mobile": fp.secChUaMobile,
    "sec-ch-ua-platform": fp.secChUaPlatform,
    "sec-fetch-dest": mode === "api" ? "empty" : fp.secFetchDest,
    "sec-fetch-mode": mode === "api" ? "cors" : fp.secFetchMode,
    "sec-fetch-site": mode === "api" ? "cross-site" : fp.secFetchSite,
    accept: mode === "api" ? "application/json, text/plain, */*" : fp.accept,
    cookie: `i18n-prefs=${loc.currency}; lc-main=${primaryLang}; zip-code=${loc.defaultZipCode}`,
    ...customHeaders
  };

  return headers;
}

/**
 * Adaptive Token-Bucket Pacer
 * Enforces 450ms–750ms randomized jitter delay between consecutive live scraper requests.
 */
export class AdaptiveScraperPacer {
  private lastRequestTimestamp: number = 0;
  private minJitterMs: number = 450;
  private maxJitterMs: number = 750;

  constructor(minJitterMs = 450, maxJitterMs = 750) {
    this.minJitterMs = minJitterMs;
    this.maxJitterMs = maxJitterMs;
  }

  public getRandomJitterMs(): number {
    return Math.floor(this.minJitterMs + Math.random() * (this.maxJitterMs - this.minJitterMs));
  }

  public async enforcePacing(): Promise<number> {
    if (process.env.NODE_ENV === "test") {
      this.lastRequestTimestamp = Date.now();
      return 0;
    }

    const now = Date.now();
    const targetDelay = this.getRandomJitterMs();
    const timeSinceLast = now - this.lastRequestTimestamp;

    if (timeSinceLast < targetDelay) {
      const waitTime = targetDelay - timeSinceLast;
      await new Promise((resolve) => setTimeout(resolve, waitTime));
      this.lastRequestTimestamp = Date.now();
      return waitTime;
    }

    this.lastRequestTimestamp = Date.now();
    return 0;
  }
}

export const globalScraperPacer = new AdaptiveScraperPacer();

export interface ScraperBackoffOptions {
  maxRetries?: number;
  baseBackoffMs?: number;
  pacer?: AdaptiveScraperPacer;
}

export interface ScraperResponse<T> {
  success: boolean;
  data?: T;
  status?: string | number;
  error?: string;
  attempts?: number;
  rateLimited?: boolean;
}

/**
 * Executes a live scraping operation with exponential backoff on HTTP 429/503/throttling.
 * If Amazon responds with 429 or 503, pauses for 3.5s with exponential decay (e.g. 3.5s, 7.0s, 14.0s)
 * and retries up to 3 times before returning RATE_LIMITED.
 */
export async function executeWithAdaptiveBackoff<T>(
  requestFn: (headers: Record<string, string>, attempt: number) => Promise<{ status: number; data?: T; ok: boolean; rawText?: string }>,
  options: ScraperBackoffOptions = {},
  marketplace: string = "US",
  mode: "document" | "api" = "document"
): Promise<ScraperResponse<T>> {
  const maxRetries = options.maxRetries ?? 3;
  const defaultBaseMs = process.env.NODE_ENV === "test" ? 5 : 3500;
  const baseBackoffMs = options.baseBackoffMs ?? defaultBaseMs;
  const pacer = options.pacer ?? globalScraperPacer;

  let attempt = 0;

  while (attempt <= maxRetries) {
    attempt++;
    await pacer.enforcePacing();

    const headers = getRotatingBrowserHeaders(marketplace, mode);

    try {
      const res = await requestFn(headers, attempt);

      if (res.ok && res.status >= 200 && res.status < 300) {
        if (res.rawText) {
          const isBlocked = /validateCaptcha|captcha|robot check|enter the characters you see below|type the characters you see in the image|server busy/i.test(res.rawText);
          if (isBlocked) {
            if (attempt <= maxRetries) {
              const backoffMs = baseBackoffMs * Math.pow(2, attempt - 1);
              await new Promise((resolve) => setTimeout(resolve, backoffMs));
              continue;
            } else {
              return {
                success: false,
                status: "RATE_LIMITED",
                error: "RATE_LIMITED",
                rateLimited: true,
                attempts: attempt
              };
            }
          }
        }

        return {
          success: true,
          data: res.data,
          status: res.status,
          attempts: attempt
        };
      }

      if (res.status === 429 || res.status === 503 || res.status === 403) {
        if (attempt <= maxRetries) {
          const backoffMs = baseBackoffMs * Math.pow(2, attempt - 1);
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
          continue;
        } else {
          return {
            success: false,
            status: "RATE_LIMITED",
            error: "RATE_LIMITED",
            rateLimited: true,
            attempts: attempt
          };
        }
      }

      return {
        success: false,
        status: res.status,
        error: `HTTP_${res.status}`,
        attempts: attempt
      };
    } catch (err: any) {
      if (attempt <= maxRetries) {
        const backoffMs = baseBackoffMs * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        continue;
      }

      return {
        success: false,
        status: "RATE_LIMITED",
        error: err?.message || "RATE_LIMITED",
        rateLimited: true,
        attempts: attempt
      };
    }
  }

  return {
    success: false,
    status: "RATE_LIMITED",
    error: "RATE_LIMITED",
    rateLimited: true,
    attempts: attempt
  };
}

/**
 * Parses raw Amazon autocomplete API responses.
 * Cleanly formats real returned strings from completion.amazon.com into candidate queue.
 * Never injects synthetic seed arrays.
 */
export function parseAutocompleteSuggestions(data: any): string[] {
  if (!data || typeof data !== "object") {
    return [];
  }

  const suggestions: string[] = [];

  if (Array.isArray(data.suggestions)) {
    for (const item of data.suggestions) {
      if (typeof item === "string" && item.trim().length > 0) {
        suggestions.push(item.trim());
      } else if (item && typeof item === "object" && typeof item.value === "string" && item.value.trim().length > 0) {
        suggestions.push(item.value.trim());
      }
    }
  }

  return suggestions;
}

/**
 * Live Autocomplete Streamer
 * Fetches live suggestions directly from completion.amazon.com using rotating fingerprints and adaptive backoff.
 */
export async function fetchLiveAutocompleteStream(
  query: string,
  marketplace: string = "US",
  alias: string = "aps"
): Promise<{ success: boolean; suggestions: string[]; status?: string | number; rateLimited?: boolean }> {
  if (!query || query.trim().length === 0) {
    return { success: true, suggestions: [] };
  }

  const loc = getMarketplaceLocalization(marketplace);
  const host = loc.completionHost || "completion.amazon.com";
  const mid = loc.mid || "ATVPDKIKX0DER";
  const cleanAlias = alias.startsWith("i=") ? alias.substring(2) : alias;

  const url = `https://${host}/api/2017/suggestions?mid=${mid}&alias=${encodeURIComponent(cleanAlias)}&prefix=${encodeURIComponent(query.trim())}`;

  const result = await executeWithAdaptiveBackoff<string[]>(
    async (headers) => {
      const response = await fetch(url, {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(5000)
      });

      if (!response.ok) {
        return { status: response.status, ok: false };
      }

      const json = await response.json();
      const suggestions = parseAutocompleteSuggestions(json);
      return { status: response.status, data: suggestions, ok: true };
    },
    {},
    marketplace,
    "api"
  );

  if (result.success && Array.isArray(result.data)) {
    return {
      success: true,
      suggestions: result.data,
      status: result.status
    };
  }

  return {
    success: false,
    suggestions: [],
    status: result.status || "RATE_LIMITED",
    rateLimited: result.rateLimited || result.status === "RATE_LIMITED"
  };
}
