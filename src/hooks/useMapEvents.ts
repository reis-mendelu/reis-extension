import { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useViewer } from './useViewer';
import { canSeeOnMap } from '../utils/eventAudience';
import { mergeDuplicateEvents } from '../utils/sameOccasion';
import type { MapEvent } from '../types/events';

/**
 * The events the MAP shows, on both trees: its pins, the Akce list and its
 * count, the peek band and a venue's card. Every society's (RE-008: the map
 * is where a student discovers societies), through `canSeeOnMap`.
 *
 * The calendar and Novinky read `useVisibleMapEvents` instead, which keeps a
 * faculty society's events to its own faculty until RE-008's "my societies"
 * is decided.
 */
export function useMapEvents(): MapEvent[] {
  const events = useAppStore((s) => s.mapEvents);
  const societies = useAppStore((s) => s.societies);
  const viewer = useViewer();
  return useMemo(
    // Filter first, then fold: an event two societies posted is one pin.
    () => mergeDuplicateEvents(events.filter((e) => canSeeOnMap(e, societies, viewer))),
    [events, societies, viewer]
  );
}
