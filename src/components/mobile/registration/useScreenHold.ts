import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { holdScreenAwake } from '../../../mobile/screenAwake';
import { shouldHoldScreen, type HoldInput } from './screenHold';

/** Whether a hold here really keeps the screen on: the native flag, or the browser's lock. */
function canHold(): boolean {
  return (
    Capacitor.isNativePlatform() || (typeof navigator !== 'undefined' && 'wakeLock' in navigator)
  );
}

/**
 * Keeps the screen on while Registrace is open and `shouldHoldScreen` says so,
 * through the ScreenAwake plugin (native) or its Wake Lock fallback. Returns
 * whether the screen is being kept on, for the banner's note.
 */
export function useScreenHold(input: HoldInput): boolean {
  const [holding, setHolding] = useState(false);
  const active = shouldHoldScreen(holding, input);
  // React's "adjust state while rendering": the latch follows the answer.
  if (active !== holding) setHolding(active);
  useEffect(() => {
    if (!active) return;
    let release: (() => Promise<void>) | null = null;
    let alive = true;
    void holdScreenAwake().then((r) => {
      if (alive) release = r;
      else void r();
    });
    return () => {
      alive = false;
      void release?.();
    };
  }, [active]);
  return active && canHold();
}
