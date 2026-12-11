import type { MapEvent } from '../types/events';

/**
 * The society events running on one calendar day (RE-006): what the phone's Den
 * strip and Týden emoji row and the extension's week header show, and what the
 * day's sheet or popover lists. Shared by both trees, hence not under mobile/.
 *
 * An event of up to three days is on every day from its date to its end date,
 * so a trip is on Monday's strip AND Wednesday's. A longer one (a collection
 * drive open for weeks) is on its first day only: on every day it took the
 * whole event row of each week it ran and hid the days with something else.
 * Its card says until when, and the map and Novinky still list it. Earliest
 * start first; an event without a
 * time after the timed ones, since "od 9:00" is the more useful thing to see
 * first. Nothing here is written anywhere: the events come from the map feed
 * every time and are never copied into the student's own calendar entries.
 */
export function eventsOnDay(events: readonly MapEvent[], iso: string): MapEvent[] {
  return events
    .filter((e) => e.date <= iso && iso <= lastCalendarDay(e))
    .sort((a, b) => {
      const ta = timeOnDay(a, iso);
      const tb = timeOnDay(b, iso);
      if (ta && tb && ta !== tb) return ta.localeCompare(tb);
      if (!!ta !== !!tb) return ta ? -1 : 1;
      return a.title.localeCompare(b.title);
    });
}

/** Longest span, in days, that the calendar shows on every day it runs. */
export const MAX_SPAN_DAYS = 3;

const DAY_MS = 86_400_000;

/** The last day the calendar shows it on: its end, or its start if it is long. */
function lastCalendarDay(e: Pick<MapEvent, 'date' | 'endDate'>): string {
  if (!e.endDate || e.endDate <= e.date) return e.date;
  const days = Math.round((Date.parse(e.endDate) - Date.parse(e.date)) / DAY_MS) + 1;
  return days > MAX_SPAN_DAYS ? e.date : e.endDate;
}

/**
 * When it starts on this day, as stored ("10:00"), or null. Only on its first
 * day: a trip's later days have no start, and its departure time on each of
 * them would read as a new start. There is no end time in the data, so there
 * is never a "10–16" to show and never a "konec neznámý" either.
 */
export function timeOnDay(e: Pick<MapEvent, 'date' | 'time'>, iso: string): string | null {
  return e.date === iso && e.time ? e.time : null;
}

/** "Akce · Pondělí 8. 12." — the sheet's and the popover's title. */
export function dayEventsTitle(
  dayIso: string,
  language: string,
  t: (key: string, params?: Record<string, string | number>) => string
): string {
  const locale = language === 'en' ? 'en-US' : 'cs-CZ';
  const day = new Date(`${dayIso}T00:00:00`).toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
  });
  return t('mobile.calendar.eventsOn', { day: day.charAt(0).toUpperCase() + day.slice(1) });
}

/**
 * The days on which a visible event STARTS: a Saturday or Sunday in this set
 * is shown in its week even to a student never taught at weekends (review of
 * #846). Only the first day, not every day an event runs: a collection drive
 * open for three weeks would otherwise add two empty-looking weekend days to
 * each of them, and a trip that leaves on Friday is already on Friday.
 */
export function eventStartDays(events: readonly Pick<MapEvent, 'date'>[]): Set<string> {
  return new Set(events.map((e) => e.date));
}
