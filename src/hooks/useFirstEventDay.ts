import type { DateInfo } from '../types/calendarTypes';
import { useVisibleMapEvents } from './useVisibleMapEvents';
import { eventsOnDay } from '../utils/dayEvents';

/** A calendar column's day as an ISO date ("2026-12-08"). */
export const dateInfoIso = (d: DateInfo): string =>
  `${d.year}-${d.month.padStart(2, '0')}-${d.day.padStart(2, '0')}`;

/**
 * The first of `isos` with a visible society event: where the week's one-time
 * event bubble points (RE-009), and what holds the lesson bubble back until
 * that one is done with.
 */
export function useFirstEventDay(isos: readonly string[]): string | null {
  const visible = useVisibleMapEvents();
  return isos.find((iso) => eventsOnDay(visible, iso).length > 0) ?? null;
}
