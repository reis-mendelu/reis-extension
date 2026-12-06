import type { MapEvent } from '../../types/events';

// One map balloon = all events sharing a venue coordinate. The soonest event
// supplies the balloon's society colour/glyph; `events` carries the rest for the
// count badge and "also here" detail.
export interface VenueGroup {
  key: string;
  coord: [number, number];
  events: MapEvent[];
  /** Floor view only: the room's floor level, and whether it is NOT the floor shown. */
  floorLevel?: number | null;
  otherFloor?: boolean;
}

export function parseEventDate(iso: string): Date {
  return new Date(`${iso}T00:00:00`);
}

// Soonest first, by ISO date then time.
export function sortByDate(events: MapEvent[]): MapEvent[] {
  return [...events].sort((a, b) =>
    a.date === b.date ? (a.time ?? '').localeCompare(b.time ?? '') : a.date.localeCompare(b.date)
  );
}

// Only pinnable (on-campus) events become balloons; off-campus events are
// list-only. Grouping key is the rounded coord so co-located events share a pin.
export function groupEventsByVenue(events: MapEvent[]): VenueGroup[] {
  const groups = new Map<string, VenueGroup>();
  for (const e of events) {
    if (!e.coord) continue;
    const key = `${e.coord[0].toFixed(5)},${e.coord[1].toFixed(5)}`;
    const g = groups.get(key);
    if (g) g.events.push(e);
    else groups.set(key, { key, coord: e.coord, events: [e] });
  }
  for (const g of groups.values()) g.events = sortByDate(g.events);
  return [...groups.values()];
}

// The panel sections into three buckets — far easier to grasp than a date
// ("it's on Thursday" beats "it's on the 9th"). `key` is a translation key the
// panel maps to a localized heading. `mapEvents` now holds the whole upcoming
// semester (not just the next two weeks), so anything 14 days out or beyond
// falls under a third "later" bucket instead of endlessly growing "Next week".
export type WeekSectionKey = 'thisWeek' | 'nextWeek' | 'later';
export interface WeekSection {
  key: WeekSectionKey;
  events: MapEvent[];
}

// 00:00 today, in local time.
function startOfDay(ref: Date): Date {
  const d = new Date(ref);
  d.setHours(0, 0, 0, 0);
  return d;
}

// Rolling window from today: "this week" = the next 7 days, "next week" = days
// 7–13, "later" = everything from day 14 on. We intentionally do NOT bucket by
// the calendar (Mon–Sun) — a calendar boundary lets "tomorrow" fall into the
// next bucket on weekends, so a row could read "Tomorrow" under a "Next week"
// heading. A rolling window keeps the label (formatEventWhen) and the section
// perfectly in sync, and each weekday appears once in the first window so a
// bare weekday is unambiguous.
export function weekSections(events: MapEvent[], now: Date = new Date()): WeekSection[] {
  const day0 = startOfDay(now).getTime();
  const bucketOf = (e: MapEvent): WeekSectionKey => {
    // Calendar days, rounded like formatEventWhen: a fixed 24h step is an
    // hour short across the spring clock change, and a day-7 event slipped
    // into "This week" while its row read as next week.
    const days = Math.round((parseEventDate(e.date).getTime() - day0) / 86400_000);
    if (days < 7) return 'thisWeek';
    if (days < 14) return 'nextWeek';
    return 'later';
  };

  const buckets = new Map<WeekSectionKey, MapEvent[]>();
  for (const e of sortByDate(events)) {
    const k = bucketOf(e);
    const arr = buckets.get(k);
    if (arr) arr.push(e);
    else buckets.set(k, [e]);
  }
  const order: WeekSectionKey[] = ['thisWeek', 'nextWeek', 'later'];
  return order.filter((k) => buckets.has(k)).map((k) => ({ key: k, events: buckets.get(k)! }));
}

export interface DayGroup {
  /** ISO date of the day. */
  day: string;
  events: MapEvent[];
}

/**
 * The map list's day groups (RE-002, mockup m3), soonest first. A multi-day
 * event that is already running sits under TODAY, not under the day it
 * started: that day is past, and a heading for it would read as a mistake.
 */
export function dayGroups(events: MapEvent[], now: Date = new Date()): DayGroup[] {
  // Local calendar day, as eventWindow's localTodayIso (not imported: that
  // file imports this one).
  const d = startOfDay(now);
  const p2 = (n: number) => String(n).padStart(2, '0');
  const today = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const groups: DayGroup[] = [];
  for (const e of sortByDate(events)) {
    const day = e.date < today ? today : e.date;
    const last = groups[groups.length - 1];
    if (last?.day === day) last.events.push(e);
    else groups.push({ day, events: [e] });
  }
  return groups;
}

// How an event's day and time read on screen: see ./eventWhen (formatEventWhen).
