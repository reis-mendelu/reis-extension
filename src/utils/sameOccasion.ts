import type { MapEvent } from '../types/events';
import type { SpolekNotification } from '../services/spolky/types';

/**
 * Two societies sometimes post the same event each (USAF and LDF, "Svařák na
 * podporu centra Tereza", December 2026), and the calendar then counted two.
 * Same title, day, end, start time and place, ignoring case and spacing, is
 * one occasion. Read on the student's device after the audience filter, so
 * nothing here decides who sees what: it only folds what one student already
 * sees into one row, hosted by every society that posted it.
 */
const norm = (s: string | null | undefined): string =>
  (s ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('cs');

function occasionKey(o: {
  title: string;
  day: string;
  endDate?: string | null;
  time?: string | null;
  location?: string | null;
}): string {
  return [norm(o.title), o.day, o.endDate ?? '', o.time ?? '', norm(o.location)].join('|');
}

/** One event per occasion, in the order given; the first copy leads and the
 *  others' societies become its `coHostIds`. */
export function mergeDuplicateEvents(events: MapEvent[]): MapEvent[] {
  const byKey = new Map<string, MapEvent>();
  const out: MapEvent[] = [];
  for (const e of events) {
    const key = occasionKey({ ...e, day: e.date });
    const lead = byKey.get(key);
    if (!lead) {
      const copy = { ...e };
      byKey.set(key, copy);
      out.push(copy);
      continue;
    }
    if (e.societyId === lead.societyId || lead.coHostIds?.includes(e.societyId)) continue;
    lead.coHostIds = [...(lead.coHostIds ?? []), e.societyId];
  }
  return out;
}

/** Novinky: one row per occasion, the first copy kept. A row with no start day
 *  (an IS notice, an academic row) is never folded. */
export function dropDuplicatePosts(rows: SpolekNotification[]): SpolekNotification[] {
  const seen = new Set<string>();
  return rows.filter((n) => {
    if (!n.startsAt) return true;
    const key = occasionKey({ ...n, day: n.startsAt });
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
