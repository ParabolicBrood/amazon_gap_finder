// src/services/workspaceCollaboration.ts
// Multi-Tab BroadcastChannel Synchronization & State Conflict Resolution Engine

export type SyncEventType = 'WATCHLIST_UPDATE' | 'THEME_UPDATE' | 'AUTOPILOT_UPDATE' | 'SETTINGS_UPDATE';

export interface SyncMessage<T = unknown> {
  type: SyncEventType;
  payload: T;
  senderTabId: string;
  timestamp: number;
  version?: number;
}

export interface WatchlistVersionedState {
  savedIds: string[];
  nicheNotes?: Record<string, string>;
  version: number;
  lastUpdated: number;
}

import { isDangerousPrototypeKey, safeJsonParse } from './security/csvSanitizer';

export interface OptimisticLockResult {
  success: boolean;
  currentVersion: number;
  data: WatchlistVersionedState;
  conflictDetected?: boolean;
  message?: string;
}

const SYNC_CHANNEL_NAME = 'amazon_gap_finder_sync';
const WATCHLIST_VERSION_KEY = 'amazon_gap_finder_watchlist_version';
const WATCHLIST_SAVED_KEY = 'amazon_gap_finder_saved_ids';
const WATCHLIST_NOTES_KEY = 'amazon_gap_finder_niche_notes';

// Tab unique identifier per window/session
const TAB_ID = typeof crypto !== 'undefined' && crypto.randomUUID
  ? crypto.randomUUID()
  : `tab-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

export function getTabId(): string {
  return TAB_ID;
}

let syncChannel: BroadcastChannel | null = null;
const memoryListeners: Set<(msg: SyncMessage) => void> = new Set();

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined') return null;
  if (!syncChannel && typeof BroadcastChannel !== 'undefined') {
    try {
      syncChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    } catch {
      syncChannel = null;
    }
  }
  return syncChannel;
}

/**
 * Broadcasts a state synchronization event to all connected browser tabs.
 */
export function broadcastSyncEvent<T = unknown>(
  type: SyncEventType,
  payload: T,
  version?: number
): SyncMessage<T> {
  const msg: SyncMessage<T> = {
    type,
    payload,
    senderTabId: TAB_ID,
    timestamp: Date.now(),
    version
  };

  const channel = getBroadcastChannel();
  if (channel) {
    try {
      channel.postMessage(msg);
    } catch (err) {
      console.warn('BroadcastChannel postMessage failed:', err);
    }
  }

  // Also notify memory listeners in local context (useful for testing & unit isolation)
  memoryListeners.forEach(listener => {
    try {
      listener(msg);
    } catch (err) {
      console.error('Error in sync memory listener:', err);
    }
  });

  return msg;
}

/**
 * Subscribes to incoming BroadcastChannel sync events from other tabs.
 */
export function subscribeToSyncEvents(handler: (msg: SyncMessage) => void): () => void {
  memoryListeners.add(handler);

  const channel = getBroadcastChannel();
  const channelHandler = (event: MessageEvent) => {
    if (event.data && event.data.senderTabId !== TAB_ID) {
      handler(event.data as SyncMessage);
    }
  };

  if (channel) {
    channel.addEventListener('message', channelHandler);
  }

  // Storage fallback listener for legacy browsers / same-origin storage sync
  const storageHandler = (event: StorageEvent) => {
    if (event.key === WATCHLIST_VERSION_KEY && event.newValue) {
      try {
        const parsed = safeJsonParse<any>(event.newValue, null);
        if (parsed) {
          handler({
            type: 'WATCHLIST_UPDATE',
            payload: parsed,
            senderTabId: 'storage-event',
            timestamp: Date.now(),
            version: parsed.version
          });
        }
      } catch {}
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', storageHandler);
  }

  return () => {
    memoryListeners.delete(handler);
    if (channel) {
      channel.removeEventListener('message', channelHandler);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', storageHandler);
    }
  };
}

export function closeSyncChannel(): void {
  if (syncChannel) {
    try {
      syncChannel.close();
    } catch {}
    syncChannel = null;
  }
  memoryListeners.clear();
}

/**
 * Reads the current Watchlist version metadata from localStorage or fallback store.
 */
export function getStoredWatchlistVersion(): { version: number; lastUpdated: number } {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(WATCHLIST_VERSION_KEY);
      if (stored) {
        const parsed = safeJsonParse<any>(stored, null);
        if (parsed) {
          return {
            version: typeof parsed.version === 'number' ? parsed.version : 1,
            lastUpdated: typeof parsed.lastUpdated === 'number' ? parsed.lastUpdated : Date.now()
          };
        }
      }
    }
  } catch {}
  return { version: 1, lastUpdated: Date.now() };
}

/**
 * Performs an optimistic locking write for Watchlist updates.
 * Prevents stale tab writes from overwriting recent modifications made by other tabs.
 */
export function applyOptimisticWatchlistUpdate(
  newSavedIds: string[],
  newNotes?: Record<string, string>,
  knownTabVersion?: number
): OptimisticLockResult {
  const currentStoredMeta = getStoredWatchlistVersion();
  const currentStoredVersion = currentStoredMeta.version;

  let conflictDetected = false;
  let finalSavedIds = [...newSavedIds];
  let finalNotes: Record<string, string> | undefined = undefined;
  if (newNotes) {
    finalNotes = {};
    for (const [k, v] of Object.entries(newNotes)) {
      if (!isDangerousPrototypeKey(k)) finalNotes[k] = v;
    }
  }

  // Detect conflict: known tab version is behind current stored version
  if (knownTabVersion !== undefined && knownTabVersion < currentStoredVersion) {
    conflictDetected = true;

    // Graceful Conflict Resolution: Perform union merge of saved IDs to prevent losing recent additions
    try {
      if (typeof localStorage !== 'undefined') {
        const storedSavedStr = localStorage.getItem(WATCHLIST_SAVED_KEY);
        const storedSavedIds: string[] = storedSavedStr ? safeJsonParse(storedSavedStr, []) : [];

        // Merge saved IDs (union)
        const mergedSet = new Set([...storedSavedIds, ...newSavedIds]);
        finalSavedIds = Array.from(mergedSet);

        // Merge notes if provided
        if (newNotes) {
          const storedNotesStr = localStorage.getItem(WATCHLIST_NOTES_KEY);
          const storedNotes: Record<string, string> = storedNotesStr ? safeJsonParse(storedNotesStr, {}) : {};
          const cleanStored: Record<string, string> = {};
          for (const [k, v] of Object.entries(storedNotes)) {
            if (!isDangerousPrototypeKey(k)) cleanStored[k] = v;
          }
          finalNotes = { ...cleanStored, ...finalNotes };
        }
      }
    } catch (e) {
      console.error('Error during optimistic lock conflict resolution merge:', e);
    }
  }

  const nextVersion = Math.max(currentStoredVersion, knownTabVersion || 0) + 1;
  const nextVersionState: WatchlistVersionedState = {
    savedIds: finalSavedIds,
    nicheNotes: finalNotes,
    version: nextVersion,
    lastUpdated: Date.now()
  };

  // Write to localStorage
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(WATCHLIST_SAVED_KEY, JSON.stringify(finalSavedIds));
      if (finalNotes) {
        localStorage.setItem(WATCHLIST_NOTES_KEY, JSON.stringify(finalNotes));
      }
      localStorage.setItem(WATCHLIST_VERSION_KEY, JSON.stringify({
        version: nextVersion,
        lastUpdated: nextVersionState.lastUpdated
      }));
    }
  } catch (err) {
    console.error('Failed to write optimistic watchlist update to localStorage:', err);
  }

  // Broadcast update to all connected tabs
  broadcastSyncEvent('WATCHLIST_UPDATE', nextVersionState, nextVersion);

  return {
    success: true,
    currentVersion: nextVersion,
    data: nextVersionState,
    conflictDetected,
    message: conflictDetected
      ? `State conflict resolved: Merged stale tab modifications into version v${nextVersion}`
      : `Watchlist updated to version v${nextVersion}`
  };
}
