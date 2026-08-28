'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { themeStore, type Theme } from '@/lib/themeStore';

/**
 * Subscribe a component to the active theme. Also syncs the store from the
 * <html data-theme> the no-flash script applied (idempotent, runs once).
 *
 * getServerSnapshot and the pre-mount client snapshot both return 'dark', so
 * SSR and first hydration agree; if the persisted choice was light, the store
 * flips right after mount and re-renders — no hydration mismatch.
 */
export function useTheme(): Theme {
  useEffect(() => {
    themeStore.init();
  }, []);

  return useSyncExternalStore(
    (cb) => themeStore.subscribe(cb),
    () => themeStore.theme,
    () => 'dark',
  );
}
