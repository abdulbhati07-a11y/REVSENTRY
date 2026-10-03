'use client';

/**
 * Tiny global theme store, mirroring scrollStore. Holds the active theme so
 * both React (via useTheme) and the R3F scene (Environment) read the *same*
 * value and react to a toggle in lock-step.
 *
 * The `<html data-theme>` attribute — set before first paint by the inline
 * script in app/layout — is the source of truth on load; this store syncs from
 * it (init) and writes back to it + localStorage (set). Default is dark, which
 * keeps the original experience byte-identical.
 */

export type Theme = 'dark' | 'light';
type Listener = (theme: Theme) => void;

const STORAGE_KEY = 'revsentry-theme';

/**
 * Browser-chrome colours, each matching that theme's `--ink-900` canvas exactly
 * (dark `33 17 9` → #211109, light `242 235 224` → #f2ebe0), so the mobile
 * address bar blends into the page in both themes. The same two literals are
 * repeated in the pre-paint script in app/layout (it must run before hydration,
 * so it cannot import from here) — keep the two in sync.
 */
const THEME_COLOR: Record<Theme, string> = {
  dark: '#211109',
  light: '#f2ebe0',
};

/** Keep <meta name="theme-color"> in step with the active theme. */
function applyThemeColor(theme: Theme) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLOR[theme]);
}

class ThemeStore {
  theme: Theme = 'dark';
  private listeners = new Set<Listener>();
  private initialized = false;

  /** Sync from the <html data-theme> the no-flash script already applied. */
  init() {
    if (this.initialized || typeof document === 'undefined') return;
    this.initialized = true;
    const attr = document.documentElement.dataset.theme;
    const next: Theme = attr === 'light' ? 'light' : 'dark';
    if (next !== this.theme) {
      this.theme = next;
      this.listeners.forEach((l) => l(next));
    }
  }

  set(theme: Theme) {
    if (theme === this.theme) return;
    this.theme = theme;
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = theme;
      applyThemeColor(theme);
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch {
        /* private mode / storage blocked — the choice just won't persist */
      }
    }
    this.listeners.forEach((l) => l(theme));
  }

  toggle() {
    this.set(this.theme === 'dark' ? 'light' : 'dark');
  }

  subscribe(l: Listener) {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  }
}

export const themeStore = new ThemeStore();
