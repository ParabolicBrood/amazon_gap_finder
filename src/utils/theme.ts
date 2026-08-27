// Theme helper module for class-based Tailwind dark/light mode persistence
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
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    localStorage.setItem('theme', theme);
  } catch (e) {
    console.error("Failed to save theme setting to localStorage:", e);
  }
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
  try {
    localStorage.setItem('theme', nextTheme);
    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  } catch (e) {
    console.error("Failed to save theme setting to localStorage:", e);
  }
  window.dispatchEvent(new Event('theme-change'));
  return nextTheme;
}

// Immediately apply saved or default theme on initialization in browser context
if (typeof window !== 'undefined') {
  applyTheme(getInitialTheme());
}
