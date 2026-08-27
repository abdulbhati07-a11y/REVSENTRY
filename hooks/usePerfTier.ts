'use client';

import { useMemo } from 'react';
import { useMediaQuery } from '@/hooks/useMediaQuery';

export type PerfTier = 'high' | 'mid' | 'low';

/**
 * Cheap heuristic performance tier. Avoids benchmarking; uses viewport +
 * device memory + pointer type. `low` on phones, `high` on large fine-pointer
 * displays with adequate memory.
 */
export function usePerfTier(): PerfTier {
  const isMobile = useMediaQuery('(max-width: 767px)');
  const isTablet = useMediaQuery('(max-width: 1024px)');
  const coarse = useMediaQuery('(pointer: coarse)');

  return useMemo<PerfTier>(() => {
    if (typeof navigator !== 'undefined') {
      // @ts-expect-error - deviceMemory is non-standard but widely available
      const mem = navigator.deviceMemory as number | undefined;
      if (mem && mem <= 4) return 'low';
    }
    if (isMobile || coarse) return 'low';
    if (isTablet) return 'mid';
    return 'high';
  }, [isMobile, isTablet, coarse]);
}
