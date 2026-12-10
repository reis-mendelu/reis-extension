import { useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { useMapEvents } from '../../hooks/useMapEvents';
import { resolveSociety } from '../../utils/societies/resolveSociety';
import { trackFeatureSignal, trackMapEventView } from '../../api/featureUsage';
import { sortByDate } from './eventHelpers';
import { eventDirectLink } from './eventLinks';
import type { MapEvent, Society } from '../../types/events';

/**
 * The events one can step through from an open event, in the list's order
 * (soonest first). A row whose tap goes straight to a link opens no card
 * (eventDirectLink), so it is not a step either, unless it is the one open:
 * a venue's card opens such an event too, and it must still find its place.
 */
export function steppableEvents(
  events: MapEvent[],
  societies: Record<string, Society>,
  openId: string | null = null
): MapEvent[] {
  return sortByDate(events).filter(
    (e) => e.id === openId || !eventDirectLink(e, resolveSociety(societies, e.societyId))
  );
}

/**
 * Stepping from the open event to the one before or after it, on every
 * surface that shows one: the phone's card and panel swipe, the iPad rail's
 * and the extension's ‹ › (EventStepper).
 *
 * Before this, seeing the next event meant Back, the list, the next row: three
 * taps (map walkthrough, 9 December 2026). A step flies the map to the event,
 * as a list tap does, and counts as a map view the same way.
 */
export function useEventSteps() {
  const events = useMapEvents();
  const societies = useAppStore((s) => s.societies);
  const selectedId = useAppStore((s) =>
    s.mapSelection?.kind === 'event' ? s.mapSelection.event.id : null
  );
  const focusEvent = useAppStore((s) => s.focusEventById);
  const order = useMemo(
    () => steppableEvents(events, societies, selectedId),
    [events, societies, selectedId]
  );
  const index = selectedId === null ? -1 : order.findIndex((e) => e.id === selectedId);

  const neighbour = (step: -1 | 1): MapEvent | null =>
    index < 0 ? null : (order[index + step] ?? null);
  const go = (step: -1 | 1) => {
    const to = neighbour(step);
    if (!to) return;
    void trackMapEventView(to.id);
    void trackFeatureSignal('map_event_opened');
    focusEvent(to.id, { fly: true });
  };
  return { index, total: order.length, neighbour, go };
}
