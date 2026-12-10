import type { MapEvent } from '../types/events';

/** What one day of a week shows under its name. */
export type WeekChipSlot =
  | { kind: 'none' }
  /** A tag starting here, `span` days wide (a multi-day event alone on its days). */
  | { kind: 'chip'; events: MapEvent[]; span: number; endIso: string }
  /** Under a tag that started on an earlier day. */
  | { kind: 'covered' };

/**
 * The week's society-event tags, Google Calendar's way (Dominik, 10. 12.): a
 * tag under each day with something on, the emoji and the title, or the count
 * when a day has more. Both trees lay their week out with this, so a phone's
 * Týden and the extension's header cannot disagree about a day.
 *
 * A multi-day event that is the only thing on each of its days is one tag
 * across them. Where it shares a day with anything else the run breaks, and
 * that day shows its own count: one tag cannot name two events.
 */
export function weekEventChips(
  days: readonly string[],
  byDay: ReadonlyMap<string, MapEvent[]>
): WeekChipSlot[] {
  const only = (iso: string | undefined) => {
    const events = iso ? (byDay.get(iso) ?? []) : [];
    return events.length === 1 ? events[0] : undefined;
  };
  const slots: WeekChipSlot[] = [];
  for (let i = 0; i < days.length; i++) {
    const events = byDay.get(days[i] ?? '') ?? [];
    if (events.length === 0) {
      slots.push({ kind: 'none' });
      continue;
    }
    const alone = only(days[i]);
    let span = 1;
    while (alone && only(days[i + span])?.id === alone.id) span++;
    slots.push({ kind: 'chip', events, span, endIso: days[i + span - 1] ?? days[i] ?? '' });
    for (let k = 1; k < span; k++) slots.push({ kind: 'covered' });
    i += span - 1;
  }
  return slots;
}
