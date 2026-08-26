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
      return {
        savedIds: (() => {
          try {
            const stored = localStorage.getItem(LS_KEYS.SAVED_IDS);
            return stored ? JSON.parse(stored) : ["niche-1", "niche-2"];
          } catch {
            return ["niche-1", "niche-2"];
          }
        })(),
        nicheNotes: (() => {
          try {
            const stored = localStorage.getItem(LS_KEYS.NOTES);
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
            const stored = localStorage.getItem(LS_KEYS.CUSTOM_NICHES);
            return stored ? JSON.parse(stored) : [];
          } catch {
            return [];
          }
        })(),
        settings: (() => {
          try {
            const stored = localStorage.getItem(LS_KEYS.SETTINGS);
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

  async deleteMonitorDurable(monitorId: string, userId?: string): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) return true;
    try {
      let query = supabase.from('product_monitors').delete().eq('id', monitorId);
      if (userId) {
        query = query.eq('user_id', userId);
      }
      const { error } = await query;
      return !error;
    } catch (err) {
      console.error('Error deleting monitor from Supabase:', err);
      return false;
    }
  },

  async saveMonitorDurable(monitor: any, userId?: string): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) return true;
    try {
      const { error } = await supabase.from('product_monitors').upsert({
        id: monitor.id,
        user_id: userId,
        config_json: monitor,
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' });
      return !error;
    } catch (err) {
      console.error('Error saving monitor in Supabase:', err);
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
    
    const migrationDone = localStorage.getItem(LS_KEYS.MIGRATION_DONE);
    if (migrationDone === 'true') return;

    try {
      const savedIdsStr = localStorage.getItem(LS_KEYS.SAVED_IDS);
      const savedIds: string[] = savedIdsStr ? JSON.parse(savedIdsStr) : [];
      
      const notesStr = localStorage.getItem(LS_KEYS.NOTES);
      const nicheNotes: Record<string, string> = notesStr ? JSON.parse(notesStr) : {};

      const settingsStr = localStorage.getItem(LS_KEYS.SETTINGS);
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

      localStorage.setItem(LS_KEYS.MIGRATION_DONE, 'true');
      console.info('Successfully completed one-time localStorage migration to Supabase.');
    } catch (err) {
      console.error('Error during localStorage migration to Supabase:', err);
    }
  }
};
