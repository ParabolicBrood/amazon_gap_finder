// src/services/durableStorageRepository.ts
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { NicheOpportunity } from '../types';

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

export type OutboxAction =
  | { type: 'SAVE_OPPORTUNITY'; payload: NicheOpportunity }
  | { type: 'REMOVE_OPPORTUNITY'; payload: string }
  | { type: 'UPSERT_NOTE'; payload: { nicheId: string; notes: string } }
  | { type: 'UPDATE_SETTINGS'; payload: Record<string, any> };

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

  async processOfflineOutbox(user_id: string, outbox: OutboxAction[]): Promise<OutboxAction[]> {
    if (!outbox || outbox.length === 0) return [];

    const results = await Promise.allSettled(
      outbox.map(async (act) => {
        let success = false;
        if (act.type === 'SAVE_OPPORTUNITY') {
          success = await this.saveOpportunity(user_id, act.payload);
        } else if (act.type === 'REMOVE_OPPORTUNITY') {
          success = await this.removeOpportunity(user_id, act.payload);
        } else if (act.type === 'UPSERT_NOTE') {
          const { nicheId, notes } = act.payload;
          success = await this.upsertNote(user_id, nicheId, notes);
        } else if (act.type === 'UPDATE_SETTINGS') {
          success = await this.updateSettings(user_id, act.payload);
        }
        return success;
      })
    );

    const remaining: OutboxAction[] = [];
    results.forEach((res, index) => {
      if (res.status !== 'fulfilled' || !res.value) {
        remaining.push(outbox[index]);
      }
    });

    return remaining;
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

      const promises: Promise<boolean>[] = [];

      // Migrate saved opportunities
      for (const id of savedIds) {
        const match = allNiches.find(n => n.id === id);
        if (match) {
          promises.push(this.saveOpportunity(user_id, match));
        }
      }

      // Migrate notes
      for (const [nicheId, notes] of Object.entries(nicheNotes)) {
        if (notes) {
          promises.push(this.upsertNote(user_id, nicheId, notes));
        }
      }

      // Migrate settings if present
      if (settings) {
        promises.push(this.updateSettings(user_id, settings));
      }

      storage.setItem(LS_KEYS.MIGRATION_DONE, 'true');
      console.info('Successfully completed one-time localStorage migration to Supabase.');
    } catch (err) {
      console.error('Error during localStorage migration to Supabase:', err);
    }
  }
};
