// Theme helper module for class-based Tailwind dark/light mode persistence
import { safeSetItem } from '../services/durableStorageRepository';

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

export function applyTheme(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  safeSetItem(THEME_STORAGE_KEY, theme);
  safeSetItem('theme', theme);
}

export function toggleTheme(): 'dark' | 'light' {
  if (typeof document === 'undefined') return 'dark';
  const isDark = document.documentElement.classList.contains('dark');
  const nextTheme: ThemeMode = isDark ? 'light' : 'dark';
  if (nextTheme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
  safeSetItem('theme', nextTheme);
  safeSetItem(THEME_STORAGE_KEY, nextTheme);
  window.dispatchEvent(new Event('theme-change'));
  return nextTheme;
}

// Immediately apply saved or default theme on initialization in browser context
if (typeof window !== 'undefined') {
  applyTheme(getInitialTheme());
}
