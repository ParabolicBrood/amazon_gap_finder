// src/hooks/useSyncState.ts
// Custom React hook to synchronize state across multiple browser tabs via BroadcastChannel

import { useEffect, useRef } from 'react';
import {
  SyncMessage,
  subscribeToSyncEvents,
  broadcastSyncEvent,
  applyOptimisticWatchlistUpdate,
  getStoredWatchlistVersion,
  WatchlistVersionedState,
  SyncEventType
} from '../services/workspaceCollaboration';
import { AppIntegrationsConfig } from '../types';

export interface UseSyncStateOptions {
  onWatchlistSync?: (state: WatchlistVersionedState) => void;
  onThemeSync?: (theme: 'light' | 'dark') => void;
  onAutoPilotSync?: (payload: unknown) => void;
  onSettingsSync?: (settings: AppIntegrationsConfig) => void;
}

export function useSyncState(options: UseSyncStateOptions = {}) {
  const optionsRef = useRef(options);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  const currentTabVersionRef = useRef<number>(getStoredWatchlistVersion().version);

  useEffect(() => {
    const unsubscribe = subscribeToSyncEvents((msg: SyncMessage) => {
      switch (msg.type) {
        case 'WATCHLIST_UPDATE':
          if (msg.version !== undefined && msg.version > currentTabVersionRef.current) {
            currentTabVersionRef.current = msg.version;
          }
          if (optionsRef.current.onWatchlistSync && msg.payload) {
            optionsRef.current.onWatchlistSync(msg.payload as WatchlistVersionedState);
          }
          break;

        case 'THEME_UPDATE':
          if (optionsRef.current.onThemeSync && (msg.payload === 'light' || msg.payload === 'dark')) {
            optionsRef.current.onThemeSync(msg.payload);
          }
          break;

        case 'AUTOPILOT_UPDATE':
          if (optionsRef.current.onAutoPilotSync) {
            optionsRef.current.onAutoPilotSync(msg.payload);
          }
          break;

        case 'SETTINGS_UPDATE':
          if (optionsRef.current.onSettingsSync) {
            optionsRef.current.onSettingsSync(msg.payload);
          }
          break;

        default:
          break;
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const updateWatchlistWithOptimisticLock = (
    savedIds: string[],
    nicheNotes?: Record<string, string>
  ) => {
    const result = applyOptimisticWatchlistUpdate(
      savedIds,
      nicheNotes,
      currentTabVersionRef.current
    );
    currentTabVersionRef.current = result.currentVersion;
    return result;
  };

  const broadcastEvent = <T = unknown>(type: SyncEventType, payload: T) => {
    return broadcastSyncEvent(type, payload);
  };

  return {
    getCurrentTabVersion: () => currentTabVersionRef.current,
    updateWatchlistWithOptimisticLock,
    broadcastEvent
  };
}
