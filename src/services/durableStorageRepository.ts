// src/services/durableStorageRepository.ts
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { NicheOpportunity } from '../types';
import { safeJsonParse } from './security/csvSanitizer';

const LS_KEYS = {
  SAVED_IDS: 'amazon_gap_finder_saved_ids',
  NOTES: 'amazon_gap_finder_niche_notes',
  CUSTOM_NICHES: 'amazon_gap_finder_custom_niches',
  SETTINGS: 'amazon_gap_finder_user_settings',
  MIGRATION_DONE: 'amazon_gap_finder_migration_completed'
};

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
            return safeJsonParse(stored, ["niche-1", "niche-2"]);
          } catch {
            return ["niche-1", "niche-2"];
          }
        })(),
        nicheNotes: (() => {
          try {
            const stored = storage.getItem(LS_KEYS.NOTES);
            return safeJsonParse(stored, {
              "niche-1": "FBA Opportunity Verified: High demand, low review barrier, 43.6% net margin.",
              "niche-2": "High-Growth Sports Niche: Pre-measured tungsten balance weights."
            });
          } catch {
            return {};
          }
        })(),
        customNiches: (() => {
          try {
            const stored = storage.getItem(LS_KEYS.CUSTOM_NICHES);
            return safeJsonParse(stored, []);
          } catch {
            return [];
          }
        })(),
        settings: (() => {
          try {
            const stored = storage.getItem(LS_KEYS.SETTINGS);
            return safeJsonParse(stored, { marketplace: 'US', theme: 'light' });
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

  async saveOpportunities(user_id: string, niches: NicheOpportunity[]): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) return false;
    if (niches.length === 0) return true;
    try {
      const now = new Date().toISOString();
      const rows = niches.map(niche => ({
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
        updated_at: now
      }));

      const { error } = await supabase.from('saved_opportunities').upsert(rows, { onConflict: 'id' });
      return !error;
    } catch (err) {
      console.error('Error batch saving opportunities in Supabase:', err);
      return false;
    }
  },

  async saveOpportunity(user_id: string, niche: NicheOpportunity): Promise<boolean> {
    return this.saveOpportunities(user_id, [niche]);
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

  async upsertNotes(user_id: string, notesMap: Record<string, string>): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) return false;
    const entries = Object.entries(notesMap).filter(([, notes]) => Boolean(notes));
    if (entries.length === 0) return true;
    try {
      const now = new Date().toISOString();
      const rows = entries.map(([niche_id, notes]) => ({
        user_id,
        niche_id,
        notes,
        updated_at: now
      }));

      const { error } = await supabase.from('niche_notes').upsert(rows, { onConflict: 'user_id,niche_id' });
      return !error;
    } catch (err) {
      console.error('Error batch upserting notes in Supabase:', err);
      return false;
    }
  },

  async upsertNote(user_id: string, nicheId: string, notes: string): Promise<boolean> {
    return this.upsertNotes(user_id, { [nicheId]: notes });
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
      const savedIds: string[] = safeJsonParse(savedIdsStr, []);
      
      const notesStr = storage.getItem(LS_KEYS.NOTES);
      const nicheNotes: Record<string, string> = safeJsonParse(notesStr, {});

      const settingsStr = storage.getItem(LS_KEYS.SETTINGS);
      const settings = safeJsonParse(settingsStr, null);

      // Pre-index allNiches into a Map for O(1) lookups instead of O(N) array searching
      const nicheMap = new Map<string, NicheOpportunity>(allNiches.map(n => [n.id, n]));

      // Match saved opportunities
      const matchedNiches: NicheOpportunity[] = [];
      for (const id of savedIds) {
        const match = nicheMap.get(id);
        if (match) {
          matchedNiches.push(match);
        }
      }

      // Concurrently batch migrate saved opportunities, notes, and settings
      const migrationTasks: Promise<boolean>[] = [];

      if (matchedNiches.length > 0) {
        migrationTasks.push(this.saveOpportunities(user_id, matchedNiches));
      }

      if (Object.keys(nicheNotes).length > 0) {
        migrationTasks.push(this.upsertNotes(user_id, nicheNotes));
      }

      if (settings) {
        migrationTasks.push(this.updateSettings(user_id, settings));
      }

      await Promise.all(migrationTasks);

      storage.setItem(LS_KEYS.MIGRATION_DONE, 'true');
      console.info('Successfully completed one-time localStorage migration to Supabase.');
    } catch (err) {
      console.error('Error during localStorage migration to Supabase:', err);
    }
  }
};
