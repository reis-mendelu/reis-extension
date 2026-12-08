import { parseEventDate } from './eventHelpers';

/**
 * One way to say WHEN a society event is, used by every surface that shows
 * one: the map list, the peek band, the event card and Novinky.
 *
 * Before this, the map said "Úterý · 10:00", the peek band the same, and
 * Novinky only "8.12." taken from the row's EXPIRY, with no weekday and no
 * time at all. A student reading Novinky could not tell whether the thing was
 * tomorrow morning or next week's evening without opening it.
 *
 * - "Dnes · od 17:00", "Zítra", for the two days a student is deciding about now;
 * - "St 9. 12. · od 17:00" otherwise: weekday AND date, so it is unambiguous at
 *   any distance (a bare weekday was ambiguous past seven days);
 * - "Po 7. 12. – Ne 13. 12." for a multi-day event, its whole span;
 * - "Probíhá · do Ne 20. 12." for a multi-day event that has started: its
 *   start is in the past and no longer the news.
 *
 * There is no end time in the data. The label never invents one and never says
 * that it is missing: a start alone is a complete answer to "when".
 */

export interface EventWhenInput {
  date: string;
  endDate: string | null;
  time: string | null;
}

type T = (key: string, params?: Record<string, string | number>) => string;

const DAY_MS = 86_400_000;

function startOfDay(ref: Date): number {
  const d = new Date(ref);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Calendar days from today to `iso`, rounded so a clock change is not an hour short. */
function daysFromToday(iso: string, now: Date): number {
  return Math.round((parseEventDate(iso).getTime() - startOfDay(now)) / DAY_MS);
}

/** A multi-day event that started before today and has not ended yet. */
export function isRunning(e: EventWhenInput, now: Date = new Date()): boolean {
  return !!e.endDate && daysFromToday(e.date, now) < 0 && daysFromToday(e.endDate, now) >= 0;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "09:00" as stored, "9:00" as written in Czech (and in the mockups). */
/** "09:00" as stored, "9:00" as written in Czech. */
export const clock = (time: string) => time.replace(/^0(\d):/, '$1:');

/**
 * "St 9. 12." / "Wed, 12/9": the locale orders weekday and date itself.
 * Capitalised wherever it sits, so the card, the detail and Novinky never
 * write "Po" in one place and "po" in another (Elijah, 2026-12-06).
 */
function weekdayDate(iso: string, locale: string): string {
  return cap(
    parseEventDate(iso).toLocaleDateString(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'numeric',
    })
  );
}

export function formatEventWhen(
  e: EventWhenInput,
  locale: string,
  t: T,
  now: Date = new Date(),
  opts: { absolute?: boolean; compact?: boolean } = {}
): string {
  if (isRunning(e, now)) {
    return t('map.ongoingUntil', { date: weekdayDate(e.endDate!, locale) });
  }
  const days = daysFromToday(e.date, now);
  // A multi-day event reads as its range everywhere it is shown, the way the
  // detail card always did: "Po 7. 12. – Ne 13. 12.". Never "Zítra – …".
  const day =
    e.endDate && e.endDate > e.date
      ? `${weekdayDate(e.date, locale)} – ${weekdayDate(e.endDate, locale)}`
      : !opts.absolute && (days === 0 || days === 1)
        ? t(days === 0 ? 'map.today' : 'map.tomorrow')
        : weekdayDate(e.date, locale);
  if (!e.time) return day;
  // `compact`: "St 9. 12. 17:00", for a notification (RE-004, mockup m4),
  // whose own " · " already separates the title and the place.
  if (opts.compact) return `${day} ${clock(e.time)}`;
  // The time is a start, never a slot: "od 17:00" (mockups m2, m7).
  return `${day} · ${t('map.fromTime', { time: clock(e.time) })}`;
}

/**
 * How far off it is: "Dnes", "Zítra", "za 3 dny", "za 5 dní". `null` for a
 * running multi-day event (its "Probíhá · do …" already says it), and for a
 * past or undateable one, where any countdown would be wrong.
 */
export function formatEventCountdown(
  e: EventWhenInput,
  t: T,
  now: Date = new Date()
): string | null {
  if (isRunning(e, now)) return null;
  const days = daysFromToday(e.date, now);
  if (!Number.isFinite(days) || days < 0) return null;
  if (days === 0) return t('map.today');
  if (days === 1) return t('map.tomorrow');
  return t(days < 5 ? 'map.inDaysFew' : 'map.inDaysMany', { n: days });
}

/**
 * The time column of the map list's day groups (RE-002): "9:00", or null when
 * there is no time to put there (none given, or a trip already running, whose
 * row says "Probíhá · do …" instead).
 */
export function formatEventClock(e: EventWhenInput, now: Date = new Date()): string | null {
  return e.time && !isRunning(e, now) ? clock(e.time) : null;
}

/** A day group's heading: "úterý 8. 12." / "Tuesday, 12/8" (shown in capitals). */
export function formatDayHeading(iso: string, locale: string): string {
  return parseEventDate(iso).toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
  });
}
