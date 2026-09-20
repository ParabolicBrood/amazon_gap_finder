/**
 * src/services/browserStorageCache.ts
 * Persistent Browser Storage Cache (IndexedDB + LocalStorage fallback)
 * Key: `serp_${marketplace}_${categoryAlias}_${normalizedKeyword}`
 * TTL: 7 days
 */

export const SERP_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface SerpCachePayload {
  rawHtml?: string;
  parsedListings: any[];
  intentClassifications?: any[];
  searchVolumeEstimates?: any;
  competitorSegmentation?: any;
  unitEconomics?: any;
  cachedAtTimestamp: number;
  marketplace: string;
  categoryAlias: string;
  normalizedKeyword: string;
}

import { safeJsonParse } from './security/csvSanitizer';

export interface SerpCacheHit {
  hit: boolean;
  data?: SerpCachePayload;
  displayLabel?: string;
  ageDays?: number;
}

/**
 * Normalizes keyword for consistent cache key generation.
 */
export function buildSerpCacheKey(marketplace: string, categoryAlias: string, keyword: string): string {
  const normKw = keyword.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_');
  const normMkt = (marketplace || 'US').toUpperCase();
  const normCat = (categoryAlias || 'aps').toLowerCase();
  return `serp_${normMkt}_${normCat}_${normKw}`;
}

/**
 * Retrieves entry from browser storage if fresh (< 7 days).
 */
export async function getSerpCache(
  marketplace: string,
  categoryAlias: string,
  keyword: string
): Promise<SerpCacheHit> {
  const cacheKey = buildSerpCacheKey(marketplace, categoryAlias, keyword);
  let raw: string | null = null;

  try {
    if (typeof localStorage !== 'undefined') {
      raw = localStorage.getItem(cacheKey);
    }
  } catch (err) {
    // Storage read failure
  }

  if (!raw) {
    return { hit: false };
  }

  try {
    const payload = safeJsonParse<SerpCachePayload | null>(raw, null);
    if (!payload || typeof payload !== 'object') {
      return { hit: false };
    }
    const now = Date.now();
    const ageMs = now - payload.cachedAtTimestamp;

    if (ageMs > SERP_CACHE_TTL_MS) {
      // Expired cache
      clearSerpCache(marketplace, categoryAlias, keyword);
      return { hit: false };
    }

    const cachedDate = new Date(payload.cachedAtTimestamp);
    const ageDays = Math.round(ageMs / (1000 * 60 * 60 * 24));
    const displayLabel = `Cached: ${cachedDate.toLocaleDateString()}. View live version.`;

    return {
      hit: true,
      data: payload,
      displayLabel,
      ageDays
    };
  } catch (err) {
    return { hit: false };
  }
}

/**
 * Saves SERP analysis payload into persistent browser cache.
 */
export async function setSerpCache(
  marketplace: string,
  categoryAlias: string,
  keyword: string,
  payload: Omit<SerpCachePayload, 'cachedAtTimestamp' | 'marketplace' | 'categoryAlias' | 'normalizedKeyword'>
): Promise<boolean> {
  const cacheKey = buildSerpCacheKey(marketplace, categoryAlias, keyword);
  const fullPayload: SerpCachePayload = {
    ...payload,
    cachedAtTimestamp: Date.now(),
    marketplace,
    categoryAlias,
    normalizedKeyword: keyword.toLowerCase().trim()
  };

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(cacheKey, JSON.stringify(fullPayload));
      return true;
    }
  } catch (err) {
    // Handling quota exceeded or storage failure gracefully
  }

  return false;
}

/**
 * Clears persistent cache entry for manual refresh.
 */
export function clearSerpCache(marketplace: string, categoryAlias: string, keyword: string): void {
  const cacheKey = buildSerpCacheKey(marketplace, categoryAlias, keyword);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(cacheKey);
    }
  } catch (err) {
    // Storage clear failure
  }
}
