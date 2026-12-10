import { useEffect, useRef, useState, type RefObject } from 'react';
import { useSwipeSteps } from '../../primitives/useSwipeSteps';

/** How long a swiped card takes to slide into place before the next one takes over. */
export const EVENT_SWIPE_SETTLE_MS = 200;

/**
 * A sideways swipe between events, on the phone's card over the map and on
 * an event in the Akce panel. Distance, speed and the change-of-mind rule are
 * the calendar's (useSwipeSteps), so every sideways swipe in the app agrees.
 *
 * `slid` is the step being animated: the card slides a whole place toward its
 * neighbour first, and only then does the neighbour become the open event, so
 * the swap is not a jump.
 */
export function useEventSwipe(
  elementRef: RefObject<HTMLElement | null>,
  /** The open event (null when none, or when this surface is not showing it). */
  openId: string | null,
  canStep: (step: -1 | 1) => boolean,
  go: (step: -1 | 1) => void
) {
  const [dx, setDx] = useState(0);
  const [slid, setSlid] = useState<-1 | 0 | 1>(0);
  const [settling, setSettling] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A slide still settling when the event changes some other way (Back, a
  // pin, the panel closing) is called off: stepping from an event that is no
  // longer open would reopen its neighbour.
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      setSlid(0);
      setDx(0);
      setSettling(false);
    };
  }, [openId]);

  const rest = () => {
    setSettling(true);
    setDx(0);
  };
  const { handlers } = useSwipeSteps({
    elementRef,
    onMove: (d) => {
      setSettling(false);
      setDx(d);
    },
    onEnd: (step) => {
      if (step === 0 || !canStep(step)) return rest();
      setSettling(true);
      setDx(0);
      setSlid(step);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = null;
        // Swapped without animation: the neighbour is already where the open
        // card now stands.
        setSettling(false);
        setSlid(0);
        go(step);
      }, EVENT_SWIPE_SETTLE_MS);
    },
    onCancel: rest,
  });
  return { dx, slid, settling, handlers };
}
