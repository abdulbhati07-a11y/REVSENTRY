'use client';

/**
 * A tiny global scroll store. Both the DOM (React) and the 3D scene read the
 * *same* normalized progress value, so the camera and the HTML never desync.
 *
 * `progress` is 0..1 across the whole document. We deliberately avoid React
 * state here — the 3D loop reads `.progress` directly every frame, and only
 * components that need to re-render subscribe.
 */

type Listener = (progress: number) => void;

class ScrollStore {
  progress = 0;
  velocity = 0;
  private listeners = new Set<Listener>();

  set(progress: number, velocity = 0) {
    this.progress = progress;
    this.velocity = velocity;
    this.listeners.forEach((l) => l(progress));
  }

  subscribe(l: Listener) {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  }
}

export const scrollStore = new ScrollStore();
