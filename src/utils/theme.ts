// Theme helper module for class-based Tailwind dark/light mode persistence
import { broadcastSyncEvent, subscribeToSyncEvents } from '../services/workspaceCollaboration';

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'amazon_gap_finder_theme';

export function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY) || localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Fallback
  }
  return 'dark'; // Default mode
}

export function applyTheme(theme: ThemeMode, broadcast: boolean = true): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    localStorage.setItem('theme', theme);
  } catch (e) {
    console.error("Failed to save theme setting to localStorage:", e);
  }

  window.dispatchEvent(new Event('theme-change'));

  if (broadcast) {
    broadcastSyncEvent('THEME_UPDATE', theme);
  }
}

export function toggleTheme(): 'dark' | 'light' {
  if (typeof document === 'undefined') return 'dark';
  const isDark = document.documentElement.classList.contains('dark');
  const nextTheme: ThemeMode = isDark ? 'light' : 'dark';
  applyTheme(nextTheme, true);
  return nextTheme;
}

// Immediately apply saved or default theme on initialization in browser context
if (typeof window !== 'undefined') {
  applyTheme(getInitialTheme(), false);

  // Subscribe to multi-tab broadcast sync for theme changes
  subscribeToSyncEvents((msg) => {
    if (msg.type === 'THEME_UPDATE' && (msg.payload === 'light' || msg.payload === 'dark')) {
      applyTheme(msg.payload, false);
    }
  });
}
