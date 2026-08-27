'use client';

import { useEffect, useState } from 'react';
import { scrollStore } from '@/lib/scrollStore';

/** Subscribe to global normalized scroll progress (0..1) as React state. */
export function useScrollProgress(): number {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    setProgress(scrollStore.progress);
    return scrollStore.subscribe(setProgress);
  }, []);

  return progress;
}
