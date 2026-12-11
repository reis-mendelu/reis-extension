import { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useViewer } from './useViewer';
import { inMyCalendar } from '../utils/societyPrefs';
import { mergeDuplicateEvents } from '../utils/sameOccasion';
import type { MapEvent } from '../types/events';

/**
 * The society events this student's CALENDAR shows (Den's strip, Týden's
 * emoji, the extension's week header and their day sheet), so they cannot
 * disagree. Filtered at READ time against who the student is (`useViewer`),
 * because the fetch is anonymous and the server never sees it, and against the
 * student's own per-society choices (RE-010, kept on the device).
 *
 * Not the map: since RE-008 the map shows every society's events
 * (`useMapEvents`).
 */
export function useVisibleMapEvents(): MapEvent[] {
  const events = useAppStore((s) => s.mapEvents);
  const societies = useAppStore((s) => s.societies);
  const prefs = useAppStore((s) => s.societyPrefs);
  const viewer = useViewer();
  return useMemo(
    // Filter first, then fold: a hidden society's copy never names it as a host.
    () => mergeDuplicateEvents(inMyCalendar(events, societies, viewer, prefs)),
    [events, societies, viewer, prefs]
  );
}
