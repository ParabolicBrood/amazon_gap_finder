import { describe, it, expect, beforeEach, vi } from 'vitest';

// Define DOM mocks if running in node environment
const classListSet = new Set<string>();
const storageMap = new Map<string, string>();
const listeners: Array<(e: any) => void> = [];

const mockDocument = {
  documentElement: {
    classList: {
      contains: (cls: string) => classListSet.has(cls),
      add: (cls: string) => classListSet.add(cls),
      remove: (cls: string) => classListSet.delete(cls),
    },
  },
};

const mockLocalStorage = {
  getItem: (key: string) => storageMap.get(key) ?? null,
  setItem: (key: string, val: string) => storageMap.set(key, val),
  clear: () => storageMap.clear(),
};

const mockWindow = {
  dispatchEvent: (event: { type: string }) => {
    listeners.forEach((fn) => fn(event));
    return true;
  },
  addEventListener: (type: string, fn: (e: any) => void) => {
    if (type === 'theme-change') listeners.push(fn);
  },
  removeEventListener: (type: string, fn: (e: any) => void) => {
    const idx = listeners.indexOf(fn);
    if (idx !== -1) listeners.splice(idx, 1);
  },
};

// Assign globals if missing in Node environment
if (typeof globalThis.document === 'undefined') {
  (globalThis as any).document = mockDocument;
}
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = mockLocalStorage;
}
if (typeof globalThis.window === 'undefined') {
  (globalThis as any).window = mockWindow;
}

import { getInitialTheme, applyTheme, toggleTheme } from '../../src/utils/theme';

describe('Theme Helper Module', () => {
  beforeEach(() => {
    storageMap.clear();
    classListSet.clear();
    listeners.length = 0;
  });

  it('getInitialTheme returns "dark" by default when localStorage is empty', () => {
    expect(getInitialTheme()).toBe('dark');
  });

  it('getInitialTheme reads saved theme from localStorage', () => {
    localStorage.setItem('amazon_gap_finder_theme', 'light');
    expect(getInitialTheme()).toBe('light');

    storageMap.clear();
    localStorage.setItem('theme', 'light');
    expect(getInitialTheme()).toBe('light');
  });

  it('applyTheme correctly adds or removes "dark" class on documentElement and persists to localStorage', () => {
    applyTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('amazon_gap_finder_theme')).toBe('dark');
    expect(localStorage.getItem('theme')).toBe('dark');

    applyTheme('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('amazon_gap_finder_theme')).toBe('light');
    expect(localStorage.getItem('theme')).toBe('light');
  });

  it('toggleTheme toggles theme, updates DOM & localStorage, and dispatches theme-change event', () => {
    const listener = vi.fn();
    window.addEventListener('theme-change', listener);

    // Initial state: not dark
    document.documentElement.classList.remove('dark');

    const next1 = toggleTheme();
    expect(next1).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('theme')).toBe('dark');
    expect(listener).toHaveBeenCalledTimes(1);

    const next2 = toggleTheme();
    expect(next2).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('theme')).toBe('light');
    expect(listener).toHaveBeenCalledTimes(2);

    window.removeEventListener('theme-change', listener);
  });
});
