/**
 * An event as a calendar entry: "Do kalendáře" on the event card (RE-005).
 *
 * The data has a start (date, and a time when the society gave one) and, for a
 * trip, an end DATE, but never an end TIME. A calendar needs an end, so:
 * - a timed one-day event lasts two hours, which the student can change in the
 *   editor before saving (the UI itself only ever says "od 17:00");
 * - an event with no time is all day;
 * - a multi-day event spans all its days, all day.
 *
 * Wall-clock parts, not a Date: event times are Prague time as the society
 * typed them. The Google link carries them with ctz=Europe/Prague; the phone's
 * own editor gets them as local time on the phone, which is where the student is.
 */

export interface CalendarEventInput {
  title: string;
  date: string;
  endDate: string | null;
  time: string | null;
  location: string | null;
  /** Free text for the entry's notes: who runs it, the link. */
  notes: string;
}

export interface WallTime {
  y: number;
  m: number;
  d: number;
  h: number;
  mi: number;
}

const DEFAULT_HOURS = 2;

function parse(iso: string, time: string | null): WallTime {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const [h, mi] = (time ?? '00:00').split(':').map(Number) as [number, number];
  return { y, m, d, h: h || 0, mi: mi || 0 };
}

/** Wall-clock arithmetic in UTC, so no clock change shifts the result. */
function add(t: WallTime, days: number, hours: number): WallTime {
  const ms = Date.UTC(t.y, t.m - 1, t.d + days, t.h + hours, t.mi);
  const x = new Date(ms);
  return {
    y: x.getUTCFullYear(),
    m: x.getUTCMonth() + 1,
    d: x.getUTCDate(),
    h: x.getUTCHours(),
    mi: x.getUTCMinutes(),
  };
}

export function calendarRange(e: Pick<CalendarEventInput, 'date' | 'endDate' | 'time'>): {
  start: WallTime;
  /** Exclusive for an all-day entry: the day after the last one. */
  end: WallTime;
  allDay: boolean;
} {
  if (e.endDate && e.endDate > e.date) {
    return { start: parse(e.date, null), end: add(parse(e.endDate, null), 1, 0), allDay: true };
  }
  if (!e.time) {
    const start = parse(e.date, null);
    return { start, end: add(start, 1, 0), allDay: true };
  }
  const start = parse(e.date, e.time);
  return { start, end: add(start, 0, DEFAULT_HOURS), allDay: false };
}

const p2 = (n: number) => String(n).padStart(2, '0');
const ymd = (t: WallTime) => `${t.y}${p2(t.m)}${p2(t.d)}`;
const ymdhms = (t: WallTime) => `${ymd(t)}T${p2(t.h)}${p2(t.mi)}00`;

/** The extension's "Do kalendáře": Google Calendar's prefilled new-event page. */
export function googleCalendarUrl(e: CalendarEventInput): string {
  const r = calendarRange(e);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: e.title,
    dates: r.allDay ? `${ymd(r.start)}/${ymd(r.end)}` : `${ymdhms(r.start)}/${ymdhms(r.end)}`,
    ctz: 'Europe/Prague',
  });
  if (e.location) params.set('location', e.location);
  if (e.notes) params.set('details', e.notes);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Epoch ms for the phone's editor, reading the wall time as the phone's local time. */
export function toLocalMs(t: WallTime): number {
  return new Date(t.y, t.m - 1, t.d, t.h, t.mi).getTime();
}
