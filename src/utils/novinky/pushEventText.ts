import { formatEventWhen, isRunning } from '../../components/CampusMap/eventWhen';
import { parseEventDate } from '../../components/CampusMap/eventHelpers';
import type { PushEvent, PushRow } from './pushPlan';

/**
 * What a society notification says (RE-004, mockup m4).
 *
 * One event is one sentence, what · when · where: "Workshop EY · St 9. 12.
 * 17:00 · Orlí 36". It used to be the title and the society's name, so the
 * student had to open the app to learn whether it was tonight or next week.
 * The day is always written out, never "Zítra": a notification stays in the
 * shade, and "Zítra" would be wrong the day after.
 *
 * Several events are the count and each title after its day: "3 akce tento
 * týden" / "Út Pro Dobro Vánoc, Út Karneval na ledě, St Workshop EY". The
 * title says "tento týden" only when all of them fall in this Monday–Sunday
 * week, "nové akce" otherwise; a weekday alone names the day only within the
 * next six days, so past that each event gives its date too.
 *
 * The society's name stays as the notification's body. iOS does not show a
 * local notification whose text is empty, so the one-line m4 sentence is the
 * title and the organiser fills the line under it.
 */

type T = (key: string, params?: Record<string, string | number>) => string;
type Text = { title: string; body: string };

const DAY_MS = 86_400_000;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Monday 00:00 of the week `now` is in. */
function weekStart(now: Date): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

/** In this Monday–Sunday week: a trip under way always is. */
function thisWeek(e: PushEvent, now: Date): boolean {
  if (isRunning(e, now)) return true;
  const start = weekStart(now);
  const at = parseEventDate(e.date).getTime();
  return at >= start && at < start + 7 * DAY_MS;
}

/** Within the next six days, where a weekday alone names one day. */
function withinSixDays(e: PushEvent, now: Date): boolean {
  if (isRunning(e, now)) return true;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const days = Math.round((parseEventDate(e.date).getTime() - today.getTime()) / DAY_MS);
  return days >= 0 && days <= 6;
}

/** "Út" within six days, "Po 14. 12." beyond, "Probíhá · do …" for a trip under way. */
function dayLabel(e: PushEvent, locale: string, t: T, now: Date, weekdayOnly: boolean): string {
  if (!weekdayOnly || isRunning(e, now)) {
    return formatEventWhen({ ...e, time: null }, locale, t, now, { absolute: true });
  }
  return cap(parseEventDate(e.date).toLocaleDateString(locale, { weekday: 'short' }));
}

const byStart = (a: PushRow & { event: PushEvent }, b: PushRow & { event: PushEvent }) =>
  `${a.event.date} ${a.event.time ?? ''}`.localeCompare(`${b.event.date} ${b.event.time ?? ''}`);

/**
 * The text of a society notification, or null when a row has no day (a cache
 * from before startsAt), which keeps the plain title-and-society text.
 */
export function societiesText(
  rows: readonly PushRow[],
  t: T,
  locale: string,
  now: Date
): Text | null {
  const dated = rows.filter((r): r is PushRow & { event: PushEvent } => !!r.event);
  if (dated.length === 0 || dated.length !== rows.length) return null;
  const [only] = dated;
  if (dated.length === 1 && only) {
    const when = formatEventWhen(only.event, locale, t, now, { absolute: true, compact: true });
    return {
      title: [only.title, when, only.event.place].filter(Boolean).join(' · '),
      body: only.body,
    };
  }
  const week = dated.every((r) => thisWeek(r.event, now));
  const near = dated.every((r) => withinSixDays(r.event, now));
  const n = dated.length;
  const key = `novinkyPush.${week ? 'societiesWeek' : 'societiesNew'}${n < 5 ? 'Few' : 'Many'}`;
  return {
    title: t(key, { n }),
    body: [...dated]
      .sort(byStart)
      .map((r) => `${dayLabel(r.event, locale, t, now, near)} ${r.title}`)
      .join(', '),
  };
}
