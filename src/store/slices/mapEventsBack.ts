import type { AppState } from '../types';

type BackState = Pick<
  AppState,
  | 'mapSelection'
  | 'mapEventsOpen'
  | 'mapEventExpanded'
  | 'clearMapSelection'
  | 'setMapEventsOpen'
  | 'setMapEventExpanded'
>;

/**
 * One step back through the map's events, innermost first. Shared by the
 * panel's "‹" and Android's back, so the two can never disagree.
 *
 * - an event opened from the Akce list → the list, at the row it came from
 * - an event card tapped open into the panel → the card
 * - the Akce list → the map
 * - an event card over the map → the map
 *
 * Before this, Back from any event opened the whole list, even one reached
 * from a pin, and Android's back ignored the events entirely and left the map
 * for Kalendář (map walkthrough, 9 December 2026).
 */
export function mapEventsBack(s: BackState): boolean {
  const event = s.mapSelection?.kind === 'event';
  if (event && s.mapEventsOpen) {
    s.clearMapSelection();
    return true;
  }
  if (event && s.mapEventExpanded) {
    s.setMapEventExpanded(false);
    return true;
  }
  if (s.mapEventsOpen) {
    s.setMapEventsOpen(false);
    return true;
  }
  if (event) {
    s.clearMapSelection();
    return true;
  }
  return false;
}
