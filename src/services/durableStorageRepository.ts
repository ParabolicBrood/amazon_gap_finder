// src/services/durableStorageRepository.ts
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { NicheOpportunity } from '../types';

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

const LS_KEYS = {
  SAVED_IDS: 'amazon_gap_finder_saved_ids',
  NOTES: 'amazon_gap_finder_niche_notes',
  CUSTOM_NICHES: 'amazon_gap_finder_custom_niches',
  SETTINGS: 'amazon_gap_finder_user_settings',
  EVIDENCE: 'amazon_gap_finder_evidence',
  IMPORTS: 'amazon_gap_finder_imports',
  SEARCH_VOLUME_OBSERVATIONS: 'amazon_gap_finder_sv_observations',
  CALIBRATION_OUTCOMES: 'amazon_gap_finder_calibration_outcomes',
  CALIBRATION_MULTIPLIERS: 'amazon_gap_finder_calibration_multipliers',
  MIGRATION_DONE: 'amazon_gap_finder_migration_completed',
  OFFLINE_CACHE: 'amazon_gap_finder_offline_cache',
  OFFLINE_OUTBOX: 'amazon_gap_finder_offline_outbox',
  MONITORS: 'fba_gap_finder_monitors_v2',
  MONITOR_ALERTS: 'fba_gap_finder_monitor_alerts_v2',
  WEBHOOK_ENDPOINTS: 'fba_gap_finder_webhooks_v2',
  WEBHOOK_DELIVERIES: 'fba_gap_finder_webhook_deliveries_v2',
  RETRY_QUEUE: 'fba_gap_finder_retry_queue_v2'
};


export interface SearchVolumeObservation {
  id: string;
  userId?: string;
  keyword: string;
  marketplace: string;
  category: string;
  sourceType: 'user-import' | 'licensed-api' | 'autocomplete-signal' | 'heuristic-fallback';
  sourceName: string;
  sourceTimestamp: number;
  isObserved: boolean;
  modelInputs: Record<string, any>;
  modelVersion: string;
  lowEstimate: number;
  likelyEstimate: number;
  highEstimate: number;
  confidenceScore: number;
  confidenceTier: string;
  rawObservationJson?: Record<string, any>;
  createdAt: number;
}

export interface CalibrationOutcome {
  id: string;
  observationId?: string;
  keyword: string;
  marketplace: string;
  category: string;
  predictedLow: number;
  predictedLikely: number;
  predictedHigh: number;
  actualObservedVolume: number;
  errorAmount: number;
  errorPercent: number;
  covered: boolean;
  calibrationMultiplier: number;
  recordedAt: number;
}

export interface DurableUserData {
  savedIds: string[];
  savedOpportunities: NicheOpportunity[];
  nicheNotes: Record<string, string>;
  customNiches: NicheOpportunity[];
  settings: Record<string, any>;
  evidenceRecords: any[];
  importedGaps: any[];
}

export const durableStorageRepository = {
  async getCurrentUser() {
    if (!isSupabaseConfigured || !supabase) return null;
    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error || !user) return null;
      return user;
    } catch {
      return null;
    }
  },

  getLocalFallbackData(): DurableUserData {
    try {
      const cached = localStorage.getItem(LS_KEYS.OFFLINE_CACHE);
      if (cached) {
        const parsed = JSON.parse(cached);
        return {
          savedIds: parsed.savedIds || ["niche-1", "niche-2"],
          savedOpportunities: parsed.savedOpportunities || [],
          nicheNotes: parsed.nicheNotes || {
            "niche-1": "FBA Opportunity Verified: High demand, low review barrier, 43.6% net margin.",
            "niche-2": "High-Growth Sports Niche: Pre-measured tungsten balance weights."
          },
          customNiches: parsed.customNiches || [],
          settings: parsed.settings || { marketplace: 'US', theme: 'light' },
          evidenceRecords: parsed.evidenceRecords || [],
          importedGaps: parsed.importedGaps || []
        };
      }
    } catch {}

    return {
      savedIds: (() => {
        try {
          const stored = localStorage.getItem(LS_KEYS.SAVED_IDS);
          return stored ? JSON.parse(stored) : ["niche-1", "niche-2"];
        } catch {
          return ["niche-1", "niche-2"];
        }
      })(),
      savedOpportunities: [],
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
      })(),
      evidenceRecords: [],
      importedGaps: []
    };
  },

  saveLocalCache(data: DurableUserData): void {
    try {
      localStorage.setItem(LS_KEYS.OFFLINE_CACHE, JSON.stringify(data));
    } catch (err) {
      console.warn('Failed to save offline cache:', err);
    }
  },

  queueOfflineAction(action: { type: string; payload: any; timestamp: number }): void {
    try {
      const outboxStr = localStorage.getItem(LS_KEYS.OFFLINE_OUTBOX);
      const outbox = outboxStr ? JSON.parse(outboxStr) : [];
      outbox.push(action);
      localStorage.setItem(LS_KEYS.OFFLINE_OUTBOX, JSON.stringify(outbox));
    } catch (err) {
      console.warn('Failed to queue offline action:', err);
    }
  },

  async flushOfflineOutbox(user_id: string): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) return false;
    try {
      const outboxStr = localStorage.getItem(LS_KEYS.OFFLINE_OUTBOX);
      if (!outboxStr) return true;
      const outbox: Array<{ type: string; payload: any; timestamp: number }> = JSON.parse(outboxStr);
      if (outbox.length === 0) return true;

      const remaining: typeof outbox = [];
      for (const act of outbox) {
        let success = false;
        if (act.type === 'SAVE_OPPORTUNITY') {
          success = await this.saveOpportunity(user_id, act.payload);
        } else if (act.type === 'REMOVE_OPPORTUNITY') {
          success = await this.removeOpportunity(user_id, act.payload);
        } else if (act.type === 'UPSERT_NOTE') {
          success = await this.upsertNote(user_id, act.payload.nicheId, act.payload.notes);
        } else if (act.type === 'UPDATE_SETTINGS') {
          success = await this.updateSettings(user_id, act.payload);
        } else if (act.type === 'SAVE_EVIDENCE') {
          success = await this.saveEvidence(user_id, act.payload.targetId, act.payload.evidence);
        }
        if (!success) {
          remaining.push(act);
        }
      }

      localStorage.setItem(LS_KEYS.OFFLINE_OUTBOX, JSON.stringify(remaining));
      return remaining.length === 0;
    } catch (err) {
      console.error('Error flushing offline outbox:', err);
      return false;
    }
  },

  async loadUserData(): Promise<DurableUserData> {
    let user: any = null;
    try {
      user = await this.getCurrentUser();
    } catch {
      return this.getLocalFallbackData();
    }

    if (!user || !supabase || !isSupabaseConfigured) {
      return this.getLocalFallbackData();
    }

    // Authenticated Supabase fetch with robust non-recursive fallback
    try {
      const [savedRes, notesRes, settingsRes, evidenceRes] = await Promise.all([
        supabase.from('saved_opportunities').select('*').eq('user_id', user.id),
        supabase.from('niche_notes').select('niche_id, notes').eq('user_id', user.id),
        supabase.from('user_settings').select('settings_json').eq('user_id', user.id).single(),
        supabase.from('estimate_evidence').select('*').eq('user_id', user.id)
      ]);

      const savedOpportunities: NicheOpportunity[] = savedRes.data ? savedRes.data.map((r: any) => ({
        id: r.id,
        title: r.title,
        category: r.category,
        subCategory: r.metrics_json?.subCategory || 'General',
        opportunityScore: r.metrics_json?.opportunityScore || 85,
        gapType: r.metrics_json?.gapType || 'Feature Gap',
        summary: r.metrics_json?.summary || '',
        monthlySearchVolume: r.metrics_json?.searchVolume || 5000,
        searchTrendPercentage: r.metrics_json?.searchTrend || 15,
        avgMonthlyRevenue: r.metrics_json?.revenue || 25000,
        avgSellingPrice: r.metrics_json?.price || 29.99,
        avgReviewsTop10: r.metrics_json?.reviews || 200,
        avgRatingTop10: r.metrics_json?.rating || 4.5,
        brandDominancePercent: r.metrics_json?.brandDominance || 40,
        competitionLevel: r.metrics_json?.competitionLevel || 'Moderate',
        unitEconomics: r.metrics_json?.unitEconomics || {
          sellingPrice: r.metrics_json?.price || 29.99,
          cogsFOB: 5.0,
          shippingDDP: 2.5,
          fbaReferralFee: 4.5,
          fbaFulfillmentFee: 5.0,
          estimatedPpcCostPerSale: 3.0,
          netProfitPerUnit: 9.99,
          netProfitMargin: 33.3,
          roiPercentage: 120,
          fbaSizeTier: 'Standard',
          packageWeightLbs: 1.0
        },
        reviewFlaws: r.metrics_json?.reviewFlaws || [],
        sourcingSpecs: r.metrics_json?.sourcingSpecs || {
          targetFobPrice: '$4 - $6',
          suggestedMoq: 500,
          primaryMaterials: ['Silicone'],
          leadTimeDays: 25,
          supplierSearchKeywords: ['silicone product'],
          qualityChecklist: ['Durability']
        },
        topKeywords: r.metrics_json?.topKeywords || [],
        launchStrategy: r.metrics_json?.launchStrategy || {
          optimizedTitle: r.title,
          bulletPoints: [],
          differentiationAngle: '',
          initialReviewTarget: 30
        },
        provenanceMeta: r.provenance_json || {}
      })) : [];

      const savedIds = savedOpportunities.map(n => n.id);
      
      const nicheNotes: Record<string, string> = {};
      if (notesRes.data) {
        notesRes.data.forEach((row: any) => {
          nicheNotes[row.niche_id] = row.notes;
        });
      }

      const settings = settingsRes.data?.settings_json || { marketplace: 'US', theme: 'light' };
      const evidenceRecords = evidenceRes.data || [];

      const resultData: DurableUserData = {
        savedIds,
        savedOpportunities,
        nicheNotes,
        customNiches: [],
        settings,
        evidenceRecords,
        importedGaps: []
      };

      // Save to offline cache
      this.saveLocalCache(resultData);

      // Attempt to flush offline outbox on successful load
      await this.flushOfflineOutbox(user.id);

      return resultData;
    } catch (err) {
      console.error('Failed to load durable user data from Supabase, falling back safely to local cache:', err);
      return this.getLocalFallbackData(); // Non-recursive fallback!
    }
  },

  async saveOpportunity(user_id: string, niche: NicheOpportunity): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) {
      this.queueOfflineAction({ type: 'SAVE_OPPORTUNITY', payload: niche, timestamp: Date.now() });
      return false;
    }
    try {
      const { error } = await supabase.from('saved_opportunities').upsert({
        id: niche.id,
        user_id,
        title: niche.title,
        category: niche.category,
        metrics_json: {
          subCategory: niche.subCategory,
          opportunityScore: niche.opportunityScore,
          gapType: niche.gapType,
          summary: niche.summary,
          searchVolume: niche.monthlySearchVolume,
          searchTrend: niche.searchTrendPercentage,
          revenue: niche.avgMonthlyRevenue,
          price: niche.avgSellingPrice,
          reviews: niche.avgReviewsTop10,
          rating: niche.avgRatingTop10,
          brandDominance: niche.brandDominancePercent,
          competitionLevel: niche.competitionLevel,
          unitEconomics: niche.unitEconomics,
          reviewFlaws: niche.reviewFlaws,
          sourcingSpecs: niche.sourcingSpecs,
          topKeywords: niche.topKeywords,
          launchStrategy: niche.launchStrategy
        },
        provenance_json: (niche as any).provenanceMeta || {},
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' });

      if (error) {
        this.queueOfflineAction({ type: 'SAVE_OPPORTUNITY', payload: niche, timestamp: Date.now() });
        return false;
      }
      return true;
    } catch (err) {
      console.error('Error saving opportunity in Supabase:', err);
      this.queueOfflineAction({ type: 'SAVE_OPPORTUNITY', payload: niche, timestamp: Date.now() });
      return false;
    }
  },

  async removeOpportunity(user_id: string, nicheId: string): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) {
      this.queueOfflineAction({ type: 'REMOVE_OPPORTUNITY', payload: nicheId, timestamp: Date.now() });
      return false;
    }
    try {
      const { error } = await supabase
        .from('saved_opportunities')
        .delete()
        .eq('id', nicheId)
        .eq('user_id', user_id);
      if (error) {
        this.queueOfflineAction({ type: 'REMOVE_OPPORTUNITY', payload: nicheId, timestamp: Date.now() });
        return false;
      }
      return true;
    } catch (err) {
      console.error('Error removing opportunity from Supabase:', err);
      this.queueOfflineAction({ type: 'REMOVE_OPPORTUNITY', payload: nicheId, timestamp: Date.now() });
      return false;
    }
  },

  async upsertNote(user_id: string, nicheId: string, notes: string): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) {
      this.queueOfflineAction({ type: 'UPSERT_NOTE', payload: { nicheId, notes }, timestamp: Date.now() });
      return false;
    }
    try {
      const { error } = await supabase.from('niche_notes').upsert({
        user_id,
        niche_id: nicheId,
        notes,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id,niche_id' });
      if (error) {
        this.queueOfflineAction({ type: 'UPSERT_NOTE', payload: { nicheId, notes }, timestamp: Date.now() });
        return false;
      }
      return true;
    } catch (err) {
      console.error('Error upserting note in Supabase:', err);
      this.queueOfflineAction({ type: 'UPSERT_NOTE', payload: { nicheId, notes }, timestamp: Date.now() });
      return false;
    }
  },

  async updateSettings(user_id: string, settings: Record<string, any>): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) {
      this.queueOfflineAction({ type: 'UPDATE_SETTINGS', payload: settings, timestamp: Date.now() });
      return false;
    }
    try {
      const { error } = await supabase.from('user_settings').upsert({
        user_id,
        settings_json: settings,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id' });
      if (error) {
        this.queueOfflineAction({ type: 'UPDATE_SETTINGS', payload: settings, timestamp: Date.now() });
        return false;
      }
      return true;
    } catch (err) {
      console.error('Error updating settings in Supabase:', err);
      this.queueOfflineAction({ type: 'UPDATE_SETTINGS', payload: settings, timestamp: Date.now() });
      return false;
    }
  },

  async saveEvidence(user_id: string, targetId: string, evidence: any): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) {
      this.queueOfflineAction({ type: 'SAVE_EVIDENCE', payload: { targetId, evidence }, timestamp: Date.now() });
      return false;
    }
    try {
      const { error } = await supabase.from('estimate_evidence').upsert({
        user_id,
        target_id: targetId,
        evidence_json: evidence,
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id,target_id' });
      if (error) {
        this.queueOfflineAction({ type: 'SAVE_EVIDENCE', payload: { targetId, evidence }, timestamp: Date.now() });
        return false;
      }
      return true;
    } catch (err) {
      console.error('Error saving evidence in Supabase:', err);
      this.queueOfflineAction({ type: 'SAVE_EVIDENCE', payload: { targetId, evidence }, timestamp: Date.now() });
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

      safeLocalStorage().setItem(LS_KEYS.MIGRATION_DONE, 'true');
      console.info('Successfully completed one-time localStorage migration to Supabase.');
    } catch (err) {
      console.error('Error during localStorage migration to Supabase:', err);
    }
  },

  async saveSearchVolumeObservation(obs: SearchVolumeObservation): Promise<boolean> {
    // 1. Always update local storage
    try {
      const existingStr = safeLocalStorage().getItem(LS_KEYS.SEARCH_VOLUME_OBSERVATIONS);
      const existing: SearchVolumeObservation[] = existingStr ? JSON.parse(existingStr) : [];
      existing.unshift(obs);
      if (existing.length > 500) existing.pop();
      safeLocalStorage().setItem(LS_KEYS.SEARCH_VOLUME_OBSERVATIONS, JSON.stringify(existing));
    } catch (err) {
      console.warn('Failed to save search volume observation locally:', err);
    }

    // 2. Persist to Supabase if configured
    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase.from('search_volume_observations').insert({
          id: obs.id,
          user_id: obs.userId || null,
          keyword: obs.keyword,
          marketplace: obs.marketplace,
          category: obs.category,
          source_type: obs.sourceType,
          source_name: obs.sourceName,
          source_timestamp: obs.sourceTimestamp,
          is_observed: obs.isObserved,
          model_inputs: obs.modelInputs,
          model_version: obs.modelVersion,
          low_estimate: obs.lowEstimate,
          likely_estimate: obs.likelyEstimate,
          high_estimate: obs.highEstimate,
          confidence_score: obs.confidenceScore,
          confidence_tier: obs.confidenceTier,
          raw_observation_json: obs.rawObservationJson || {}
        });
        if (!error) return true;
      } catch (err) {
        console.warn('Supabase saveSearchVolumeObservation failed:', err);
      }
    }
    return true;
  },

  async getSearchVolumeObservations(filter?: { marketplace?: string; category?: string }): Promise<SearchVolumeObservation[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        let query = supabase.from('search_volume_observations').select('*').order('created_at', { ascending: false }).limit(200);
        if (filter?.marketplace) query = query.eq('marketplace', filter.marketplace);
        if (filter?.category) query = query.eq('category', filter.category);
        const { data, error } = await query;
        if (!error && data) {
          return data.map((r: any) => ({
            id: r.id,
            userId: r.user_id,
            keyword: r.keyword,
            marketplace: r.marketplace,
            category: r.category,
            sourceType: r.source_type,
            sourceName: r.source_name,
            sourceTimestamp: Number(r.source_timestamp),
            isObserved: r.is_observed,
            modelInputs: r.model_inputs || {},
            modelVersion: r.model_version,
            lowEstimate: Number(r.low_estimate),
            likelyEstimate: Number(r.likely_estimate),
            highEstimate: Number(r.high_estimate),
            confidenceScore: Number(r.confidence_score),
            confidenceTier: r.confidence_tier,
            rawObservationJson: r.raw_observation_json || {},
            createdAt: new Date(r.created_at).getTime()
          }));
        }
      } catch (err) {
        console.warn('Failed to fetch observations from Supabase:', err);
      }
    }

    try {
      const storedStr = safeLocalStorage().getItem(LS_KEYS.SEARCH_VOLUME_OBSERVATIONS);
      if (storedStr) {
        let list: SearchVolumeObservation[] = JSON.parse(storedStr);
        if (filter?.marketplace) list = list.filter(o => o.marketplace === filter.marketplace);
        if (filter?.category) list = list.filter(o => o.category === filter.category);
        return list;
      }
    } catch {}
    return [];
  },

  async saveCalibrationOutcome(outcome: CalibrationOutcome): Promise<boolean> {
    try {
      const existingStr = safeLocalStorage().getItem(LS_KEYS.CALIBRATION_OUTCOMES);
      const existing: CalibrationOutcome[] = existingStr ? JSON.parse(existingStr) : [];
      existing.unshift(outcome);
      if (existing.length > 500) existing.pop();
      safeLocalStorage().setItem(LS_KEYS.CALIBRATION_OUTCOMES, JSON.stringify(existing));
    } catch (err) {
      console.warn('Failed to save calibration outcome locally:', err);
    }

    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase.from('calibration_outcomes').insert({
          id: outcome.id,
          observation_id: outcome.observationId || null,
          keyword: outcome.keyword,
          marketplace: outcome.marketplace,
          category: outcome.category,
          predicted_low: outcome.predictedLow,
          predicted_likely: outcome.predictedLikely,
          predicted_high: outcome.predictedHigh,
          actual_observed_volume: outcome.actualObservedVolume,
          error_amount: outcome.errorAmount,
          error_percent: outcome.errorPercent,
          covered: outcome.covered,
          calibration_multiplier: outcome.calibrationMultiplier
        });
        if (!error) return true;
      } catch (err) {
        console.warn('Supabase saveCalibrationOutcome failed:', err);
      }
    }
    return true;
  },

  async getCalibrationOutcomes(filter?: { marketplace?: string; category?: string }): Promise<CalibrationOutcome[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        let query = supabase.from('calibration_outcomes').select('*').order('recorded_at', { ascending: false }).limit(200);
        if (filter?.marketplace) query = query.eq('marketplace', filter.marketplace);
        if (filter?.category) query = query.eq('category', filter.category);
        const { data, error } = await query;
        if (!error && data) {
          return data.map((r: any) => ({
            id: r.id,
            observationId: r.observation_id,
            keyword: r.keyword,
            marketplace: r.marketplace,
            category: r.category,
            predictedLow: Number(r.predicted_low),
            predictedLikely: Number(r.predicted_likely),
            predictedHigh: Number(r.predicted_high),
            actualObservedVolume: Number(r.actual_observed_volume),
            errorAmount: Number(r.error_amount),
            errorPercent: Number(r.error_percent),
            covered: Boolean(r.covered),
            calibrationMultiplier: Number(r.calibration_multiplier),
            recordedAt: new Date(r.recorded_at).getTime()
          }));
        }
      } catch (err) {
        console.warn('Failed to fetch calibration outcomes from Supabase:', err);
      }
    }

    try {
      const storedStr = safeLocalStorage().getItem(LS_KEYS.CALIBRATION_OUTCOMES);
      if (storedStr) {
        let list: CalibrationOutcome[] = JSON.parse(storedStr);
        if (filter?.marketplace) list = list.filter(o => o.marketplace === filter.marketplace);
        if (filter?.category) list = list.filter(o => o.category === filter.category);
        return list;
      }
    } catch {}
    return [];
  },

  async getDurableCalibrationMultiplier(category: string, marketplace: string): Promise<number> {
    const key = `${category.trim().toLowerCase()}_${marketplace.trim().toUpperCase()}`;
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('category_marketplace_calibrations')
          .select('multiplier')
          .eq('category', category)
          .eq('marketplace', marketplace)
          .single();
        if (!error && data) {
          return Number(data.multiplier);
        }
      } catch {}
    }

    try {
      const storedStr = safeLocalStorage().getItem(LS_KEYS.CALIBRATION_MULTIPLIERS);
      if (storedStr) {
        const map = JSON.parse(storedStr);
        if (map[key] !== undefined) return map[key];
      }
    } catch {}

    return 1.0;
  },

  async saveDurableCalibrationMultiplier(category: string, marketplace: string, multiplier: number): Promise<boolean> {
    const clamped = Math.max(0.2, Math.min(5.0, multiplier));
    const key = `${category.trim().toLowerCase()}_${marketplace.trim().toUpperCase()}`;
    try {
      const storedStr = safeLocalStorage().getItem(LS_KEYS.CALIBRATION_MULTIPLIERS);
      const map = storedStr ? JSON.parse(storedStr) : {};
      map[key] = clamped;
      safeLocalStorage().setItem(LS_KEYS.CALIBRATION_MULTIPLIERS, JSON.stringify(map));
    } catch (err) {
      console.warn('Failed to save calibration multiplier locally:', err);
    }

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.from('category_marketplace_calibrations').upsert({
          category,
          marketplace,
          multiplier: clamped,
          updated_at: new Date().toISOString()
        }, { onConflict: 'category,marketplace' });
      } catch (err) {
        console.warn('Failed to upsert calibration multiplier in Supabase:', err);
      }
    }

    return true;
  },

  // ==================================================
  // DURABLE MONITORS, ALERTS, WEBHOOKS, RETRY QUEUE
  // ==================================================
  async getMonitorsDurable(workspaceId = 'default-workspace', isDemo = false): Promise<any[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('monitors')
          .select('*')
          .eq('workspace_id', workspaceId)
          .eq('is_demo', isDemo);
        if (!error && data) {
          return data.map(m => ({
            id: m.id,
            workspaceId: m.workspace_id,
            name: m.name,
            targetType: m.target_type,
            targetValue: m.target_value,
            marketplace: m.marketplace,
            dataSource: m.data_source,
            refreshSchedule: m.refresh_schedule,
            thresholds: m.thresholds,
            enabled: m.enabled,
            lastCheckedTimestamp: m.last_checked_timestamp,
            lastState: m.last_state,
            isDemo: m.is_demo,
            createdAt: new Date(m.created_at).getTime(),
            updatedAt: new Date(m.updated_at).getTime()
          }));
        }
      } catch (err) {
        console.warn('Failed to fetch monitors from Supabase:', err);
      }
    }

    try {
      const raw = safeLocalStorage().getItem(LS_KEYS.MONITORS);
      if (raw) {
        const list = JSON.parse(raw);
        return list.filter((m: any) => (m.workspaceId || 'default-workspace') === workspaceId && Boolean(m.isDemo) === isDemo);
      }
    } catch {}
    return [];
  },

  async saveMonitorDurable(monitor: any): Promise<boolean> {
    const workspaceId = monitor.workspaceId || 'default-workspace';
    const isDemo = Boolean(monitor.isDemo);

    try {
      const raw = safeLocalStorage().getItem(LS_KEYS.MONITORS);
      const list = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((m: any) => m.id === monitor.id);
      if (idx >= 0) list[idx] = monitor;
      else list.unshift(monitor);
      safeLocalStorage().setItem(LS_KEYS.MONITORS, JSON.stringify(list));
    } catch (err) {
      console.warn('Failed to save monitor locally:', err);
    }

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.from('monitors').upsert({
          id: monitor.id,
          workspace_id: workspaceId,
          name: monitor.name,
          target_type: monitor.targetType,
          target_value: monitor.targetValue,
          marketplace: monitor.marketplace || 'US',
          data_source: monitor.dataSource || 'Keepa API',
          refresh_schedule: monitor.refreshSchedule || 'daily',
          thresholds: monitor.thresholds || {},
          enabled: monitor.enabled !== false,
          last_checked_timestamp: monitor.lastCheckedTimestamp || Date.now(),
          last_state: monitor.lastState || {},
          is_demo: isDemo,
          updated_at: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Failed to save monitor to Supabase:', err);
      }
    }

    return true;
  },

  async deleteMonitorDurable(monitorId: string): Promise<boolean> {
    try {
      const raw = safeLocalStorage().getItem(LS_KEYS.MONITORS);
      if (raw) {
        const list = JSON.parse(raw).filter((m: any) => m.id !== monitorId);
        safeLocalStorage().setItem(LS_KEYS.MONITORS, JSON.stringify(list));
      }
    } catch {}

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.from('monitors').delete().eq('id', monitorId);
      } catch (err) {
        console.warn('Failed to delete monitor from Supabase:', err);
      }
    }

    return true;
  },

  async getMonitorAlertsDurable(workspaceId = 'default-workspace', isDemo = false): Promise<any[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('monitor_alerts')
          .select('*')
          .eq('workspace_id', workspaceId)
          .eq('is_demo', isDemo)
          .order('created_at', { ascending: false });
        if (!error && data) {
          return data.map(a => ({
            id: a.id,
            monitorId: a.monitor_id,
            workspaceId: a.workspace_id,
            monitorName: a.monitor_name,
            targetValue: a.target_value,
            alertType: a.alert_type,
            severity: a.severity,
            title: a.title,
            message: a.message,
            evidenceSource: a.evidence_source,
            confidencePercent: Number(a.confidence_percent),
            dataFreshnessTimestamp: Number(a.data_freshness_timestamp),
            previousValue: a.previous_value !== null ? Number(a.previous_value) : undefined,
            currentValue: a.current_value !== null ? Number(a.current_value) : undefined,
            status: a.status,
            deduplicationKey: a.deduplication_key,
            isDemo: a.is_demo,
            webhookDispatched: a.webhook_dispatched,
            emailSent: a.email_sent,
            createdAt: new Date(a.created_at).getTime()
          }));
        }
      } catch (err) {
        console.warn('Failed to fetch monitor alerts from Supabase:', err);
      }
    }

    try {
      const raw = safeLocalStorage().getItem(LS_KEYS.MONITOR_ALERTS);
      if (raw) {
        const list = JSON.parse(raw);
        return list.filter((a: any) => (a.workspaceId || 'default-workspace') === workspaceId && Boolean(a.isDemo) === isDemo);
      }
    } catch {}
    return [];
  },

  async saveMonitorAlertDurable(alert: any): Promise<boolean> {
    const workspaceId = alert.workspaceId || 'default-workspace';
    const isDemo = Boolean(alert.isDemo);

    try {
      const raw = safeLocalStorage().getItem(LS_KEYS.MONITOR_ALERTS);
      const list = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((a: any) => a.id === alert.id);
      if (idx >= 0) list[idx] = alert;
      else list.unshift(alert);
      safeLocalStorage().setItem(LS_KEYS.MONITOR_ALERTS, JSON.stringify(list.slice(0, 300)));
    } catch (err) {
      console.warn('Failed to save alert locally:', err);
    }

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.from('monitor_alerts').upsert({
          id: alert.id,
          monitor_id: alert.monitorId,
          workspace_id: workspaceId,
          monitor_name: alert.monitorName,
          target_value: alert.targetValue,
          alert_type: alert.alertType,
          severity: alert.severity || 'warning',
          title: alert.title,
          message: alert.message,
          evidence_source: alert.evidenceSource,
          confidence_percent: alert.confidencePercent || 90,
          data_freshness_timestamp: alert.dataFreshnessTimestamp || Date.now(),
          previous_value: alert.previousValue ?? null,
          current_value: alert.currentValue ?? null,
          status: alert.status || 'active',
          deduplication_key: alert.deduplicationKey || `dedup_${alert.monitorId}_${alert.alertType}_${alert.targetValue}`,
          is_demo: isDemo,
          webhook_dispatched: Boolean(alert.webhookDispatched),
          email_sent: Boolean(alert.emailSent)
        });
      } catch (err) {
        console.warn('Failed to save alert to Supabase:', err);
      }
    }

    return true;
  },

  async getWebhookEndpointsDurable(workspaceId = 'default-workspace', isDemo = false): Promise<any[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('webhook_endpoints')
          .select('*')
          .eq('workspace_id', workspaceId)
          .eq('is_demo', isDemo);
        if (!error && data) {
          return data.map(w => ({
            id: w.id,
            workspaceId: w.workspace_id,
            name: w.name,
            url: w.url,
            platform: w.platform,
            secretToken: w.secret_token,
            enabled: w.enabled,
            events: w.events,
            minViabilityThreshold: Number(w.min_viability_threshold),
            minGapThreshold: Number(w.min_gap_threshold),
            minVolumeThreshold: Number(w.min_volume_threshold),
            isDemo: w.is_demo,
            createdAt: new Date(w.created_at).getTime()
          }));
        }
      } catch (err) {
        console.warn('Failed to fetch webhooks from Supabase:', err);
      }
    }

    try {
      const raw = safeLocalStorage().getItem(LS_KEYS.WEBHOOK_ENDPOINTS);
      if (raw) {
        const list = JSON.parse(raw);
        return list.filter((w: any) => (w.workspaceId || 'default-workspace') === workspaceId && Boolean(w.isDemo) === isDemo);
      }
    } catch {}
    return [];
  },

  async saveWebhookEndpointDurable(endpoint: any): Promise<boolean> {
    const workspaceId = endpoint.workspaceId || 'default-workspace';
    const isDemo = Boolean(endpoint.isDemo);

    try {
      const raw = safeLocalStorage().getItem(LS_KEYS.WEBHOOK_ENDPOINTS);
      const list = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((w: any) => w.id === endpoint.id);
      if (idx >= 0) list[idx] = endpoint;
      else list.unshift(endpoint);
      safeLocalStorage().setItem(LS_KEYS.WEBHOOK_ENDPOINTS, JSON.stringify(list));
    } catch (err) {
      console.warn('Failed to save webhook endpoint locally:', err);
    }

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.from('webhook_endpoints').upsert({
          id: endpoint.id,
          workspace_id: workspaceId,
          name: endpoint.name,
          url: endpoint.url,
          platform: endpoint.platform || 'custom',
          secret_token: endpoint.secretToken || null,
          enabled: endpoint.enabled !== false,
          events: endpoint.events || {},
          min_viability_threshold: endpoint.minViabilityThreshold || 70,
          min_gap_threshold: endpoint.minGapThreshold || 70,
          min_volume_threshold: endpoint.minVolumeThreshold || 1000,
          is_demo: isDemo
        });
      } catch (err) {
        console.warn('Failed to save webhook to Supabase:', err);
      }
    }

    return true;
  },

  async saveWebhookDeliveryDurable(delivery: any): Promise<boolean> {
    const workspaceId = delivery.workspaceId || 'default-workspace';
    const isDemo = Boolean(delivery.isDemo);

    try {
      const raw = safeLocalStorage().getItem(LS_KEYS.WEBHOOK_DELIVERIES);
      const list = raw ? JSON.parse(raw) : [];
      list.unshift(delivery);
      safeLocalStorage().setItem(LS_KEYS.WEBHOOK_DELIVERIES, JSON.stringify(list.slice(0, 300)));
    } catch (err) {
      console.warn('Failed to save webhook delivery locally:', err);
    }

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.from('webhook_deliveries').insert({
          id: delivery.id,
          endpoint_id: delivery.endpointId,
          workspace_id: workspaceId,
          event_type: delivery.eventType,
          idempotency_key: delivery.idempotencyKey,
          status_code: delivery.statusCode,
          request_payload: delivery.requestPayload || {},
          response_body: delivery.responseBody || '',
          execution_time_ms: delivery.executionTimeMs || 0,
          attempts: delivery.attempts || 1,
          is_demo: isDemo
        });
      } catch (err) {
        console.warn('Failed to save webhook delivery to Supabase:', err);
      }
    }

    return true;
  },

  async getWebhookDeliveriesDurable(workspaceId = 'default-workspace'): Promise<any[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('webhook_deliveries')
          .select('*')
          .eq('workspace_id', workspaceId)
          .order('created_at', { ascending: false })
          .limit(100);
        if (!error && data) {
          return data.map(d => ({
            id: d.id,
            endpointId: d.endpoint_id,
            workspaceId: d.workspace_id,
            eventType: d.event_type,
            idempotencyKey: d.idempotency_key,
            statusCode: d.status_code,
            requestPayload: d.request_payload,
            responseBody: d.response_body,
            executionTimeMs: d.execution_time_ms,
            attempts: d.attempts,
            isDemo: d.is_demo,
            createdAt: new Date(d.created_at).getTime()
          }));
        }
      } catch (err) {
        console.warn('Failed to fetch webhook deliveries from Supabase:', err);
      }
    }

    try {
      const raw = safeLocalStorage().getItem(LS_KEYS.WEBHOOK_DELIVERIES);
      if (raw) {
        const list = JSON.parse(raw);
        return list.filter((d: any) => (d.workspaceId || 'default-workspace') === workspaceId);
      }
    } catch {}
    return [];
  },

  async getRetryQueueDurable(workspaceId = 'default-workspace', status = 'pending'): Promise<any[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        let query = supabase
          .from('retry_queue')
          .select('*')
          .eq('workspace_id', workspaceId);
        if (status) query = query.eq('status', status);
        const { data, error } = await query;
        if (!error && data) {
          return data.map(q => ({
            id: q.id,
            workspaceId: q.workspace_id,
            itemType: q.item_type,
            endpointId: q.endpoint_id,
            payload: q.payload,
            attempts: q.attempts,
            maxAttempts: q.max_attempts,
            nextRetryTimestamp: Number(q.next_retry_timestamp),
            backoffFactorSeconds: q.backoff_factor_seconds,
            lastError: q.last_error,
            status: q.status,
            isDemo: q.is_demo,
            createdAt: new Date(q.created_at).getTime()
          }));
        }
      } catch (err) {
        console.warn('Failed to fetch retry queue from Supabase:', err);
      }
    }

    try {
      const raw = safeLocalStorage().getItem(LS_KEYS.RETRY_QUEUE);
      if (raw) {
        const list = JSON.parse(raw);
        return list.filter((q: any) => (q.workspaceId || 'default-workspace') === workspaceId && (!status || q.status === status));
      }
    } catch {}
    return [];
  },

  async saveRetryQueueItemDurable(item: any): Promise<boolean> {
    const workspaceId = item.workspaceId || 'default-workspace';
    const isDemo = Boolean(item.isDemo);

    try {
      const raw = safeLocalStorage().getItem(LS_KEYS.RETRY_QUEUE);
      const list = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((q: any) => q.id === item.id);
      if (idx >= 0) list[idx] = item;
      else list.unshift(item);
      safeLocalStorage().setItem(LS_KEYS.RETRY_QUEUE, JSON.stringify(list));
    } catch (err) {
      console.warn('Failed to save retry item locally:', err);
    }

    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.from('retry_queue').upsert({
          id: item.id,
          workspace_id: workspaceId,
          item_type: item.itemType || 'webhook',
          endpoint_id: item.endpointId || null,
          payload: item.payload || {},
          attempts: item.attempts || 1,
          max_attempts: item.maxAttempts || 5,
          next_retry_timestamp: item.nextRetryTimestamp || Date.now(),
          backoff_factor_seconds: item.backoffFactorSeconds || 60,
          last_error: item.lastError || null,
          status: item.status || 'pending',
          is_demo: isDemo
        });
      } catch (err) {
        console.warn('Failed to save retry item to Supabase:', err);
      }
    }

    return true;
  }
};


