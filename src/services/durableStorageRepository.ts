// src/services/durableStorageRepository.ts
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { NicheOpportunity } from '../types';

export const LS_KEYS = {
  SAVED_IDS: 'amazon_gap_finder_saved_ids',
  NOTES: 'amazon_gap_finder_niche_notes',
  CUSTOM_NICHES: 'amazon_gap_finder_custom_niches',
  SETTINGS: 'amazon_gap_finder_user_settings',
  MIGRATION_DONE: 'amazon_gap_finder_migration_completed'
};

/**
 * 3.8 MB Quota Warning Threshold (out of standard 5 MB browser limit)
 * Note: UTF-16 strings in JS consume 2 bytes per character in string length calculation.
 */
export const STORAGE_QUOTA_BYTES = 5 * 1024 * 1024; // 5 MB
export const EVICTION_THRESHOLD_BYTES = 3.8 * 1024 * 1024; // 3.8 MB

const inMemoryFallbackStore: Record<string, string> = {};

export function safeLocalStorage() {
  if (typeof localStorage !== 'undefined') {
    return localStorage;
  }
  return {
    getItem: (key: string) => inMemoryFallbackStore[key] || null,
    setItem: (key: string, value: string) => { inMemoryFallbackStore[key] = value; },
    removeItem: (key: string) => { delete inMemoryFallbackStore[key]; },
    clear: () => { Object.keys(inMemoryFallbackStore).forEach(k => delete inMemoryFallbackStore[k]); }
  };
}

/**
 * Calculates current localStorage byte usage across all stored keys.
 * UTF-16 string length * 2 bytes.
 */
export function getStorageUsage(): { bytesUsed: number; megabytesUsed: number } {
  let bytesUsed = 0;
  if (typeof localStorage !== 'undefined') {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
          const val = localStorage.getItem(key) || '';
          bytesUsed += (key.length + val.length) * 2;
        }
      }
    } catch {
      // Ignore if access error
    }
  } else {
    for (const [key, val] of Object.entries(inMemoryFallbackStore)) {
      bytesUsed += (key.length + val.length) * 2;
    }
  }
  return {
    bytesUsed,
    megabytesUsed: Number((bytesUsed / (1024 * 1024)).toFixed(2))
  };
}

/**
 * Evicts the oldest 30% of cached SERP snapshots based on cachedAtTimestamp.
 */
export function evictLRUSerpSnapshots(): number {
  const serpItems: Array<{ key: string; timestamp: number }> = [];

  if (typeof localStorage !== 'undefined') {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('serp_')) {
          const val = localStorage.getItem(key);
          if (val) {
            try {
              const parsed = JSON.parse(val);
              const timestamp = parsed.cachedAtTimestamp || parsed.retrievedTimestamp || 0;
              serpItems.push({ key, timestamp });
            } catch {
              serpItems.push({ key, timestamp: 0 });
            }
          }
        }
      }
    } catch {
      // Ignore
    }
  } else {
    for (const [key, val] of Object.entries(inMemoryFallbackStore)) {
      if (key.startsWith('serp_')) {
        try {
          const parsed = JSON.parse(val);
          const timestamp = parsed.cachedAtTimestamp || parsed.retrievedTimestamp || 0;
          serpItems.push({ key, timestamp });
        } catch {
          serpItems.push({ key, timestamp: 0 });
        }
      }
    }
  }

  if (serpItems.length === 0) return 0;

  // Sort by oldest timestamp first (ascending)
  serpItems.sort((a, b) => a.timestamp - b.timestamp);

  // Evict oldest 30% (minimum 1 item if list is non-empty)
  const countToEvict = Math.max(1, Math.ceil(serpItems.length * 0.30));
  const toEvict = serpItems.slice(0, countToEvict);

  let evictedCount = 0;
  const storage = safeLocalStorage();
  for (const item of toEvict) {
    try {
      storage.removeItem(item.key);
      evictedCount++;
    } catch {
      // Ignore
    }
  }

  return evictedCount;
}

/**
 * Safely drops transient cache entries (SERP snapshots, webhooks, monitoring retry queues, etc.).
 */
export function clearTransientCaches(): void {
  const transientPrefixes = ['serp_', 'amz_gap_finder_webhook_', 'amz_gap_finder_monitor_'];
  if (typeof localStorage !== 'undefined') {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && transientPrefixes.some(prefix => key.startsWith(prefix))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
    } catch {
      // Ignore
    }
  } else {
    Object.keys(inMemoryFallbackStore).forEach(k => {
      if (transientPrefixes.some(prefix => k.startsWith(prefix))) {
        delete inMemoryFallbackStore[k];
      }
    });
  }
}

/**
 * Automated storage quota auditor before writing to localStorage.
 * If total storage consumption > 3.8 MB, triggers LRU eviction of oldest 30% SERP snapshots.
 */
export function auditStorageQuota(): void {
  const { bytesUsed } = getStorageUsage();
  if (bytesUsed >= EVICTION_THRESHOLD_BYTES) {
    console.warn(`[StorageQuotaAuditor] High localStorage usage: ${(bytesUsed / (1024 * 1024)).toFixed(2)}MB >= 3.8MB threshold. Triggering LRU SERP snapshot eviction.`);
    evictLRUSerpSnapshots();
  }
}

/**
 * Compresses stored JSON snapshots using lightweight string compression / selective field serialization,
 * explicitly omitting raw HTML blobs (`rawHtml`).
 */
export function compressSerpSnapshot(payload: any): any {
  if (!payload || typeof payload !== 'object') return payload;

  const clone = { ...payload };
  if ('rawHtml' in clone) {
    delete clone.rawHtml;
  }

  // Also sanitize parsedListings if any entry contains rawHtml
  if (Array.isArray(clone.parsedListings)) {
    clone.parsedListings = clone.parsedListings.map((item: any) => {
      if (item && typeof item === 'object' && 'rawHtml' in item) {
        const { rawHtml, ...itemRest } = item;
        return itemRest;
      }
      return item;
    });
  }

  return clone;
}

/**
 * Wraps `localStorage.setItem` in try...catch block to catch QuotaExceededError,
 * safely drop transient caches, and retry saving critical user state.
 */
export function safeSetItem(key: string, value: string): boolean {
  // Pre-write quota audit & LRU eviction check
  auditStorageQuota();

  const storage = safeLocalStorage();

  try {
    storage.setItem(key, value);
    return true;
  } catch (err: any) {
    const isQuotaError =
      err instanceof DOMException &&
      (err.code === 22 ||
        err.code === 1014 ||
        err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        (err.message && err.message.toLowerCase().includes('quota')));

    if (isQuotaError) {
      console.warn(`[safeSetItem] QuotaExceededError encountered for key "${key}". Dropping transient caches and retrying.`);

      // Step 1: Evict oldest 30% SERP snapshots first
      evictLRUSerpSnapshots();

      try {
        storage.setItem(key, value);
        return true;
      } catch (retryErr) {
        // Step 2: Drop all transient caches if first retry fails
        console.warn(`[safeSetItem] Evicting SERP snapshots was insufficient. Clearing all transient caches to save critical key "${key}".`);
        clearTransientCaches();

        try {
          storage.setItem(key, value);
          return true;
        } catch (finalErr) {
          console.error(`[safeSetItem] Failed to set item "${key}" even after dropping transient caches:`, finalErr);
          return false;
        }
      }
    } else {
      console.error(`[safeSetItem] Error setting localStorage key "${key}":`, err);
      return false;
    }
  }
}

export interface DurableUserData {
  savedIds: string[];
  nicheNotes: Record<string, string>;
  customNiches: NicheOpportunity[];
  settings: Record<string, any>;
}

export const durableStorageRepository = {
  async getCurrentUser() {
    if (!isSupabaseConfigured || !supabase) return null;
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return null;
    return user;
  },

  async loadUserData(): Promise<DurableUserData> {
    const user = await this.getCurrentUser();

    if (!user || !supabase) {
      // Fallback to localStorage
      const storage = safeLocalStorage();
      return {
        savedIds: (() => {
          try {
            const stored = storage.getItem(LS_KEYS.SAVED_IDS);
            return stored ? JSON.parse(stored) : ["niche-1", "niche-2"];
          } catch {
            return ["niche-1", "niche-2"];
          }
        })(),
        nicheNotes: (() => {
          try {
            const stored = storage.getItem(LS_KEYS.NOTES);
            return stored ? JSON.parse(stored) : {
              "niche-1": "FBA Opportunity Verified: High demand, low review barrier, 43.6% net margin.",
              "niche-2": "High-Growth Sports Niche: Pre-measured tungsten balance weights."
            };
          } catch {
            return {};
          }
        })(),
        customNiches: (() => {
          try {
            const stored = storage.getItem(LS_KEYS.CUSTOM_NICHES);
            return stored ? JSON.parse(stored) : [];
          } catch {
            return [];
          }
        })(),
        settings: (() => {
          try {
            const stored = storage.getItem(LS_KEYS.SETTINGS);
            return stored ? JSON.parse(stored) : { marketplace: 'US', theme: 'light' };
          } catch {
            return { marketplace: 'US', theme: 'light' };
          }
        })()
      };
    }

    // Authenticated Supabase fetch
    try {
      const [savedRes, notesRes, settingsRes] = await Promise.all([
        supabase.from('saved_opportunities').select('id').eq('user_id', user.id),
        supabase.from('niche_notes').select('niche_id, notes').eq('user_id', user.id),
        supabase.from('user_settings').select('settings_json').eq('user_id', user.id).single()
      ]);

      const savedIds = savedRes.data ? savedRes.data.map(r => r.id) : ["niche-1", "niche-2"];
      
      const nicheNotes: Record<string, string> = {};
      if (notesRes.data) {
        notesRes.data.forEach((row: any) => {
          nicheNotes[row.niche_id] = row.notes;
        });
      }

      const settings = settingsRes.data?.settings_json || { marketplace: 'US', theme: 'light' };

      return {
        savedIds,
        nicheNotes,
        customNiches: [],
        settings
      };
    } catch (err) {
      console.error('Failed to load durable user data from Supabase, falling back to local:', err);
      return this.loadUserData();
    }
  },

  async saveOpportunity(user_id: string, niche: NicheOpportunity): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) return false;
    try {
      const { error } = await supabase.from('saved_opportunities').upsert({
        id: niche.id,
        user_id,
        title: niche.title,
        category: niche.category,
        metrics_json: {
          searchVolume: niche.monthlySearchVolume,
          revenue: niche.avgMonthlyRevenue,
          price: niche.avgSellingPrice,
          reviews: niche.avgReviewsTop10,
          margin: niche.unitEconomics.netProfitMargin
        },
        provenance_json: (niche as any).provenanceMeta || {},
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' });

      return !error;
    } catch (err) {
      console.error('Error saving opportunity in Supabase:', err);
      return false;
    }
  },

  async removeOpportunity(user_id: string, nicheId: string): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) return false;
    try {
      const { error } = await supabase
        .from('saved_opportunities')
        .delete()
        .eq('id', nicheId)
        .eq('user_id', user_id);
      return !error;
    } catch (err) {
      console.error('Error removing opportunity from Supabase:', err);
      return false;
    }
  },

  async upsertNote(user_id: string, nicheId: string, notes: string): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) return false;
    try {
      const { error } = await supabase.from('niche_notes').upsert({
        user_id,
        niche_id: nicheId,
        notes,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id,niche_id' });
      return !error;
    } catch (err) {
      console.error('Error upserting note in Supabase:', err);
      return false;
    }
  },

  async updateSettings(user_id: string, settings: Record<string, any>): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) return false;
    try {
      const { error } = await supabase.from('user_settings').upsert({
        user_id,
        settings_json: settings,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id' });
      return !error;
    } catch (err) {
      console.error('Error updating settings in Supabase:', err);
      return false;
    }
  },

  // Safe one-time localStorage migration path that does not duplicate records
  async migrateLocalStorageToSupabase(user_id: string, allNiches: NicheOpportunity[]): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;
    
    const storage = safeLocalStorage();
    const migrationDone = storage.getItem(LS_KEYS.MIGRATION_DONE);
    if (migrationDone === 'true') return;

    try {
      const savedIdsStr = storage.getItem(LS_KEYS.SAVED_IDS);
      const savedIds: string[] = savedIdsStr ? JSON.parse(savedIdsStr) : [];
      
      const notesStr = storage.getItem(LS_KEYS.NOTES);
      const nicheNotes: Record<string, string> = notesStr ? JSON.parse(notesStr) : {};

      const settingsStr = storage.getItem(LS_KEYS.SETTINGS);
      const settings = settingsStr ? JSON.parse(settingsStr) : null;

      // Migrate saved opportunities
      for (const id of savedIds) {
        const match = allNiches.find(n => n.id === id);
        if (match) {
          await this.saveOpportunity(user_id, match);
        }
      }

      // Migrate notes
      for (const [nicheId, notes] of Object.entries(nicheNotes)) {
        if (notes) {
          await this.upsertNote(user_id, nicheId, notes);
        }
      }

      // Migrate settings if present
      if (settings) {
        await this.updateSettings(user_id, settings);
      }

      safeSetItem(LS_KEYS.MIGRATION_DONE, 'true');
      console.info('Successfully completed one-time localStorage migration to Supabase.');
    } catch (err) {
      console.error('Error during localStorage migration to Supabase:', err);
    }
  }
};
