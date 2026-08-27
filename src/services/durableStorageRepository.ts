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

  async loadMonitorsDurable(userId?: string): Promise<any[]> {
    if (!isSupabaseConfigured || !supabase) return [];
    try {
      let query = supabase.from('product_monitors').select('config_json');
      if (userId) {
        query = query.eq('user_id', userId);
      }
      const { data, error } = await query;
      if (error || !data) return [];
      return data.map(r => r.config_json);
    } catch (err) {
      console.error('Error loading monitors from Supabase:', err);
      return [];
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

  /**
   * Helper to execute an individual outbox action.
   */
  async executeOutboxAction(user_id: string, act: OutboxAction): Promise<boolean> {
    if (act.type === 'SAVE_OPPORTUNITY') {
      return this.saveOpportunity(user_id, act.payload);
    } else if (act.type === 'REMOVE_OPPORTUNITY') {
      return this.removeOpportunity(user_id, act.payload);
    } else if (act.type === 'UPSERT_NOTE') {
      return this.upsertNote(user_id, act.payload.nicheId, act.payload.notes);
    } else if (act.type === 'UPDATE_SETTINGS') {
      return this.updateSettings(user_id, act.payload);
    }
    return false;
  },

  /**
   * Helper to derive entity grouping key to preserve FIFO order for dependent operations on the same entity.
   */
  getEntityKey(act: OutboxAction): string {
    if (act.type === 'SAVE_OPPORTUNITY') return `opp:${act.payload.id}`;
    if (act.type === 'REMOVE_OPPORTUNITY') return `opp:${act.payload}`;
    if (act.type === 'UPSERT_NOTE') return `note:${act.payload.nicheId}`;
    if (act.type === 'UPDATE_SETTINGS') return 'settings';
    return 'default';
  },

  /**
   * Process offline outbox items in parallel per distinct entity using Promise.allSettled(),
   * while executing actions for the same entity sequentially in FIFO order to prevent race conditions.
   * Returns array of actions that failed or were blocked and should remain in outbox for retry.
   */
  async processOfflineOutbox(user_id: string, outbox: OutboxAction[]): Promise<OutboxAction[]> {
    if (!outbox || !outbox.length) return [];
    if (!isSupabaseConfigured || !supabase) return outbox;

    // Group actions by entity key to maintain entity-level FIFO sequencing
    const grouped = new Map<string, OutboxAction[]>();
    for (const act of outbox) {
      const key = this.getEntityKey(act);
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key)!.push(act);
    }

    // Process each entity group concurrently
    const groupResults = await Promise.allSettled(
      Array.from(grouped.values()).map(async (entityActions) => {
        const remainingForEntity: OutboxAction[] = [];
        let aborted = false;

        for (const act of entityActions) {
          if (aborted) {
            remainingForEntity.push(act);
            continue;
          }

          let success = false;
          try {
            success = await this.executeOutboxAction(user_id, act);
          } catch {
            success = false;
          }

          if (!success) {
            remainingForEntity.push(act);
            aborted = true; // Stop processing subsequent dependent actions for this entity
          }
        }
        return remainingForEntity;
      })
    );

    const remaining: OutboxAction[] = [];
    groupResults.forEach((res) => {
      if (res.status === 'fulfilled') {
        remaining.push(...res.value);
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

      // Parallelize migration tasks
      const oppPromises = savedIds
        .map(id => allNiches.find(n => n.id === id))
        .filter((n): n is NicheOpportunity => Boolean(n))
        .map(n => this.saveOpportunity(user_id, n));

      const notePromises = Object.entries(nicheNotes)
        .filter(([_, notes]) => Boolean(notes))
        .map(([nicheId, notes]) => this.upsertNote(user_id, nicheId, notes));

      const settingsPromise = settings ? [this.updateSettings(user_id, settings)] : [];

      const results = await Promise.allSettled([...oppPromises, ...notePromises, ...settingsPromise]);

      const allSucceeded = results.every(res => res.status === 'fulfilled' && res.value === true);

      if (allSucceeded) {
        storage.setItem(LS_KEYS.MIGRATION_DONE, 'true');
        console.info('Successfully completed one-time localStorage migration to Supabase.');
      } else {
        console.warn('Partial failure during localStorage migration to Supabase. Migration flag not set, will retry on next launch.');
      }
    } catch (err) {
      console.error('Error during localStorage migration to Supabase:', err);
    }
  }
};
