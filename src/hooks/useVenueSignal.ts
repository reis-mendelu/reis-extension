import { useEffect } from 'react';
import { trackVenueSignal } from '../data/venueSignals';
import type { VenueSignalKind } from '../data/venueSignals';

/**
 * Count this install for a venue once its card or tab is SHOWN. A write over
 * what is already on screen, not a data fetch, like `useScreenSignal`; the
 * session latch and the once-a-day row are `trackFeatureSignal`'s, so a student
 * who opens the card ten times is one install that opened it. `active` is for
 * a surface that stays mounted while hidden: it counts on the transition to shown.
 */
export function useVenueSignal(pinId: string, kind: VenueSignalKind, active = true): void {
  useEffect(() => {
    if (active) trackVenueSignal(pinId, kind);
  }, [pinId, kind, active]);
}
