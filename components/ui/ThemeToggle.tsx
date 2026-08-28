'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { themeStore } from '@/lib/themeStore';
import { useTheme } from '@/hooks/useTheme';

/**
 * Persisted dark/light toggle. The palette is driven by `<html data-theme>`
 * (globals.css) which themeStore flips; that same store notifies the 3D scene,
 * so the landing background follows in lock-step.
 *
 * A `mounted` guard keeps SSR output (the dark-default Sun) identical to the
 * first client render, avoiding a hydration mismatch; the real icon appears the
 * instant after mount.
 */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const theme = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isLight = mounted && theme === 'light';

  return (
    <button
      type="button"
      onClick={() => themeStore.toggle()}
      aria-label={isLight ? 'Switch to dark theme' : 'Switch to light theme'}
      title={isLight ? 'Switch to dark theme' : 'Switch to light theme'}
      data-cursor="expand"
      className={
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-bone/15 text-bone-soft transition-colors duration-300 hover:border-ember/60 hover:text-ember-bright ' +
        className
      }
    >
      {isLight ? <Moon size={15} /> : <Sun size={15} />}
    </button>
  );
}
