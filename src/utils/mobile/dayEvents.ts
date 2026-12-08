import type { MapEvent } from '../../types/events';

/**
 * The society events running on one calendar day (RE-006): what the Den strip
 * and the Týden emoji row show, and what the day's panel lists.
 *
 * A multi-day event is on every day from its date to its end date, so a trip is
 * on Monday's strip AND Wednesday's. Earliest start first; an event without a
 * time after the timed ones, since "od 9:00" is the more useful thing to see
 * first. Nothing here is written anywhere: the events come from the map feed
 * every time and are never copied into the student's own calendar entries.
 */
export function eventsOnDay(events: readonly MapEvent[], iso: string): MapEvent[] {
  return events
    .filter((e) => e.date <= iso && iso <= (e.endDate && e.endDate > e.date ? e.endDate : e.date))
    .sort((a, b) => {
      const ta = timeOnDay(a, iso);
      const tb = timeOnDay(b, iso);
      if (ta && tb && ta !== tb) return ta.localeCompare(tb);
      if (!!ta !== !!tb) return ta ? -1 : 1;
      return a.title.localeCompare(b.title);
    });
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

/** "09:00" as stored, "9:00" as written in Czech (eventWhen's clock). */
export const clockLabel = (time: string) => time.replace(/^0(\d):/, '$1:');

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
