import { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useViewer } from './useViewer';
import { visibleToStudent } from '../utils/eventAudience';
import type { MapEvent } from '../types/events';

/**
 * The society events this student's CALENDAR shows (Den's strip, Týden's
 * emoji, the extension's week header and their day sheet), so they cannot
 * disagree. Filtered at READ time against who the student is (`useViewer`),
 * because the fetch is anonymous and the server never sees it.
 *
 * Not the map: since RE-008 the map shows every society's events
 * (`useMapEvents`).
 */
export function useVisibleMapEvents(): MapEvent[] {
  const events = useAppStore((s) => s.mapEvents);
  const societies = useAppStore((s) => s.societies);
  const viewer = useViewer();
  return useMemo(() => visibleToStudent(events, societies, viewer), [events, societies, viewer]);
}
