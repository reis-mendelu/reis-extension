import { useEffect, useState } from 'react';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}
interface WakeLockLike {
  request: (type: 'screen') => Promise<WakeLockSentinelLike>;
}

/** Whether this WebView offers the Screen Wake Lock API at all. */
export function wakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}

/**
 * Keeps the screen on while `active` (decision 13, v1 without a native
 * plugin: the WebView's Screen Wake Lock API). Released when `active` turns
 * false or the screen closes; taken again when the app comes back to the
 * front, since the system drops the lock when the page is hidden.
 * Returns whether the lock is held.
 */
export function useScreenWakeLock(active: boolean): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!active || !wakeLockSupported()) return;
    const api = (navigator as unknown as { wakeLock: WakeLockLike }).wakeLock;
    let sentinel: WakeLockSentinelLike | null = null;
    let alive = true;
    const take = () => {
      if (document.visibilityState !== 'visible') return;
      api
        .request('screen')
        .then((s) => {
          if (!alive) return void s.release().catch(() => {});
          sentinel = s;
          setHeld(true);
        })
        .catch(() => setHeld(false));
    };
    take();
    document.addEventListener('visibilitychange', take);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', take);
      void sentinel?.release().catch(() => {});
      setHeld(false);
    };
  }, [active]);
  return held;
}
