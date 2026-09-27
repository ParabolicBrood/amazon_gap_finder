import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { safeLocalStorage, durableStorageRepository } from '../durableStorageRepository';

describe('safeLocalStorage helper', () => {
  const originalLocalStorage = globalThis.localStorage;

  afterEach(() => {
    vi.unstubAllGlobals();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  describe('when localStorage is defined in the global environment', () => {
    beforeEach(() => {
      // Ensure global.localStorage is defined
      const mockStore: Record<string, string> = {};
      const mockLocalStorage = {
        getItem: vi.fn((key: string) => mockStore[key] || null),
        setItem: vi.fn((key: string, value: string) => { mockStore[key] = value.toString(); }),
        removeItem: vi.fn((key: string) => { delete mockStore[key]; }),
        clear: vi.fn(() => { Object.keys(mockStore).forEach(k => delete mockStore[k]); })
      };
      vi.stubGlobal('localStorage', mockLocalStorage);
    });

    it('returns global localStorage object', () => {
      const storage = safeLocalStorage();
      expect(storage).toBe(globalThis.localStorage);
    });

    it('successfully delegates getItem, setItem, removeItem, and clear', () => {
      const storage = safeLocalStorage();
      storage.setItem('test_key', 'test_value');
      expect(storage.getItem('test_key')).toBe('test_value');

      storage.removeItem('test_key');
      expect(storage.getItem('test_key')).toBeNull();

      storage.setItem('key1', 'val1');
      storage.setItem('key2', 'val2');
      storage.clear();
      expect(storage.getItem('key1')).toBeNull();
      expect(storage.getItem('key2')).toBeNull();
    });
  });

  describe('when localStorage is undefined (SSR / non-browser environment)', () => {
    beforeEach(() => {
      vi.stubGlobal('localStorage', undefined);
    });

    it('returns in-memory fallback store object', () => {
      const storage = safeLocalStorage();
      expect(storage).toBeDefined();
      expect(typeof storage.getItem).toBe('function');
      expect(typeof storage.setItem).toBe('function');
      expect(typeof storage.removeItem).toBe('function');
      expect(typeof storage.clear).toBe('function');
    });

    it('stores and retrieves items in in-memory fallback', () => {
      const storage = safeLocalStorage();
      expect(storage.getItem('non_existent')).toBeNull();

      storage.setItem('theme', 'dark');
      expect(storage.getItem('theme')).toBe('dark');
    });

    it('removes items correctly from fallback store', () => {
      const storage = safeLocalStorage();
      storage.setItem('token', 'abc-123');
      expect(storage.getItem('token')).toBe('abc-123');

      storage.removeItem('token');
      expect(storage.getItem('token')).toBeNull();
    });

    it('clears all items from fallback store', () => {
      const storage = safeLocalStorage();
      storage.setItem('k1', 'v1');
      storage.setItem('k2', 'v2');
      expect(storage.getItem('k1')).toBe('v1');

      storage.clear();
      expect(storage.getItem('k1')).toBeNull();
      expect(storage.getItem('k2')).toBeNull();
    });
  });

  describe('durableStorageRepository integration with safeLocalStorage', () => {
    it('loads default data when localStorage is empty or unauthenticated', async () => {
      const data = await durableStorageRepository.loadUserData();
      expect(data.savedIds).toEqual(['niche-1', 'niche-2']);
      expect(data.settings).toEqual({ marketplace: 'US', theme: 'light' });
      expect(Array.isArray(data.customNiches)).toBe(true);
    });

    it('loads custom stored data from safeLocalStorage when present', async () => {
      const storage = safeLocalStorage();
      storage.setItem('amazon_gap_finder_saved_ids', JSON.stringify(['custom-1', 'custom-2']));
      storage.setItem('amazon_gap_finder_user_settings', JSON.stringify({ marketplace: 'DE', theme: 'dark' }));

      const data = await durableStorageRepository.loadUserData();
      expect(data.savedIds).toEqual(['custom-1', 'custom-2']);
      expect(data.settings).toEqual({ marketplace: 'DE', theme: 'dark' });
    });

    it('handles malformed JSON gracefully in local storage fallback', async () => {
      const storage = safeLocalStorage();
      storage.setItem('amazon_gap_finder_saved_ids', 'invalid-json{{{');
      storage.setItem('amazon_gap_finder_user_settings', 'corrupted');

      const data = await durableStorageRepository.loadUserData();
      expect(data.savedIds).toEqual(['niche-1', 'niche-2']);
      expect(data.settings).toEqual({ marketplace: 'US', theme: 'light' });
    });

    it('returns false on upsertNotes when Supabase is not configured', async () => {
      const result = await durableStorageRepository.upsertNotes('user-123', {});
      expect(result).toBe(false);
    });
  });
});
