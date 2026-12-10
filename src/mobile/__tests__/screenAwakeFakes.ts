import { vi } from 'vitest';

/** A WakeLockSentinel the browser could hand back, with its `release` event. */
export function fakeSentinel() {
  const listeners: (() => void)[] = [];
  const s = {
    released: false,
    release: vi.fn(async () => {
      if (s.released) return;
      s.released = true;
      listeners.forEach((l) => l());
    }),
    addEventListener: (_type: string, l: () => void) => listeners.push(l),
  };
  return s;
}

export function setWakeLock(value: unknown) {
  Object.defineProperty(navigator, 'wakeLock', { value, configurable: true });
}

export function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

export const settle = () => new Promise((r) => setTimeout(r, 0));
