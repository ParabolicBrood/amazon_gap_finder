import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { detectDataConflict, formatEvidenceTag } from '../../src/services/dataSanitizer';
import {
  broadcastSyncEvent,
  subscribeToSyncEvents,
  applyOptimisticWatchlistUpdate,
  getStoredWatchlistVersion,
  closeSyncChannel,
  SyncMessage
} from '../../src/services/workspaceCollaboration';

// Ensure localStorage mock is present in node test environment
const mockStorage: Record<string, string> = {};
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (key: string) => mockStorage[key] || null,
    setItem: (key: string, value: string) => { mockStorage[key] = value; },
    removeItem: (key: string) => { delete mockStorage[key]; },
    clear: () => { Object.keys(mockStorage).forEach(k => delete mockStorage[k]); }
  };
}

describe('Data Integrity & Conflict Detection', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  afterEach(() => {
    closeSyncChannel();
  });

  it('should flag data conflict when Helium 10 (86,000) differs from SERP (4,300) by >30%', () => {
    const conflict = detectDataConflict(
      'Search Volume',
      { name: 'Live SERP Velocity', value: 4300 },
      { name: 'Helium 10', value: 86000 }
    );

    expect(conflict.hasConflict).toBe(true);
    expect(conflict.variancePct).toBeGreaterThan(30);
    expect(conflict.formattedAlertText).toContain('🚨 DATA CONFLICT DETECTED');
    expect(conflict.recommendedValue).toBe(4300);
  });

  it('should NOT flag conflict when metrics are within 30%', () => {
    const noConflict = detectDataConflict(
      'Search Volume',
      { name: 'Live SERP Velocity', value: 4300 },
      { name: 'Amazon Brand Analytics', value: 5000 }
    );

    expect(noConflict.hasConflict).toBe(false);
  });

  it('should format standardized evidence tags correctly', () => {
    expect(formatEvidenceTag('OBSERVED')).toBe('[OBSERVED]');
    expect(formatEvidenceTag('CALCULATED')).toBe('[CALCULATED]');
    expect(formatEvidenceTag('ESTIMATED')).toBe('[ESTIMATED]');
    expect(formatEvidenceTag('ASSUMED')).toBe('[ASSUMED]');
  });

  describe('Multi-Tab BroadcastChannel Synchronization', () => {
    it('should broadcast and receive synchronization events across subscriber tabs', () => {
      const receivedMessages: SyncMessage[] = [];
      const unsubscribe = subscribeToSyncEvents((msg) => {
        receivedMessages.push(msg);
      });

      broadcastSyncEvent('THEME_UPDATE', 'dark');
      broadcastSyncEvent('AUTOPILOT_UPDATE', { keyword: 'berberine powder', status: 'COMPLETED' });

      expect(receivedMessages.length).toBe(2);
      expect(receivedMessages[0].type).toBe('THEME_UPDATE');
      expect(receivedMessages[0].payload).toBe('dark');
      expect(receivedMessages[1].type).toBe('AUTOPILOT_UPDATE');

      unsubscribe();
    });
  });

  describe('Watchlist Optimistic Locking & Conflict Resolution', () => {
    it('should update Watchlist version monotonically when write target version is up to date', () => {
      const update1 = applyOptimisticWatchlistUpdate(['niche-1', 'niche-2'], { 'niche-1': 'Note A' }, 1);

      expect(update1.success).toBe(true);
      expect(update1.conflictDetected).toBe(false);
      expect(update1.currentVersion).toBe(2);
      expect(update1.data.savedIds).toEqual(['niche-1', 'niche-2']);

      const storedVersion = getStoredWatchlistVersion();
      expect(storedVersion.version).toBe(2);
    });

    it('should detect stale tab write and merge saved items without overwriting recent modifications', () => {
      // Tab 1 updates to version 2
      applyOptimisticWatchlistUpdate(['niche-1', 'niche-2'], { 'niche-1': 'Tab 1 Note' }, 1);

      // Tab 2 has stale version 1 and tries to save 'niche-3'
      const staleTabResult = applyOptimisticWatchlistUpdate(['niche-3'], { 'niche-3': 'Tab 2 Note' }, 1);

      expect(staleTabResult.conflictDetected).toBe(true);
      expect(staleTabResult.message).toContain('State conflict resolved');
      expect(staleTabResult.currentVersion).toBe(3);

      // Union merge check: niche-1, niche-2, niche-3 preserved
      expect(staleTabResult.data.savedIds).toContain('niche-1');
      expect(staleTabResult.data.savedIds).toContain('niche-2');
      expect(staleTabResult.data.savedIds).toContain('niche-3');
    });
  });
});
