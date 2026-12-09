import { useEffect, useState } from 'react';
import { holdScreenAwake, isScreenKeptOn, onScreenKeptChange } from '../../../mobile/screenAwake';
import { shouldHoldScreen, type HoldInput } from './screenHold';

/**
 * Keeps the screen on while Registrace is open and `shouldHoldScreen` says so,
 * through the ScreenAwake plugin (native) or its Wake Lock fallback. Returns
 * whether the screen really is kept on now, for the banner's note: false while
 * the request is pending or refused, or after the browser took the lock back,
 * so the banner asks the student to keep it on.
 */
export function useScreenHold(input: HoldInput): boolean {
  const [holding, setHolding] = useState(false);
  const [kept, setKept] = useState(false);
  const active = shouldHoldScreen(holding, input);
  // React's "adjust state while rendering": the latch follows the answer.
  if (active !== holding) setHolding(active);
  useEffect(() => {
    if (!active) return;
    let release: (() => Promise<void>) | null = null;
    let alive = true;
    const stop = onScreenKeptChange(() => setKept(isScreenKeptOn()));
    void holdScreenAwake().then((r) => {
      if (!alive) return void r();
      release = r;
      setKept(isScreenKeptOn());
    });
    return () => {
      alive = false;
      stop();
      setKept(false);
      void release?.();
    };
  }, [active]);
  return active && kept;
}
