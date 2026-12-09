import { describe, it, expect } from 'vitest';
import { sortByDate, groupEventsByVenue, weekSections, dayGroups } from '../eventHelpers';
import { formatEventWhen } from '../eventWhen';
import { MOCK_MAP_EVENTS } from './fixtures/mockMapEvents';
import type { MapEvent } from '../../../types/events';

describe('eventHelpers', () => {
  it('sortByDate orders soonest first by date then time', () => {
    const sorted = sortByDate(MOCK_MAP_EVENTS);
    for (let i = 1; i < sorted.length; i++) {
      const a = `${sorted[i - 1].date}${sorted[i - 1].time ?? ''}`;
      const b = `${sorted[i].date}${sorted[i].time ?? ''}`;
      expect(a <= b).toBe(true);
    }
  });

  it('groupEventsByVenue excludes off-campus and keeps every pinnable event', () => {
    const groups = groupEventsByVenue(MOCK_MAP_EVENTS);
    const pinnable = MOCK_MAP_EVENTS.filter((e) => e.coord).length;
    const grouped = groups.reduce((n, g) => n + g.events.length, 0);
    expect(grouped).toBe(pinnable);
  });

  it('groupEventsByVenue clusters two events sharing a coordinate into one group', () => {
    const base = MOCK_MAP_EVENTS.find((e) => e.coord)!;
    const a: MapEvent = { ...base, id: 'a' };
    const b: MapEvent = { ...base, id: 'b' };
    const groups = groupEventsByVenue([a, b]);
    expect(groups).toHaveLength(1);
    expect(groups[0].events).toHaveLength(2);
  });

  it('groupEventsByVenue ignores events with null coord', () => {
    const off: MapEvent = { ...MOCK_MAP_EVENTS[0], id: 'x', coord: null };
    expect(groupEventsByVenue([off])).toHaveLength(0);
  });

  it('weekSections buckets into this week / next week / later (day 14+ → later)', () => {
    const ev = (id: string, date: string): MapEvent => ({ ...MOCK_MAP_EVENTS[0], id, date });
    const now = new Date('2026-01-05T12:00:00'); // a Monday
    const sections = weekSections(
      [ev('a', '2026-01-07'), ev('b', '2026-01-13'), ev('c', '2026-01-20')],
      now
    );
    expect(sections.map((s) => s.key)).toEqual(['thisWeek', 'nextWeek', 'later']);
    expect(sections[0].events.map((e) => e.id)).toEqual(['a']);
    expect(sections[1].events.map((e) => e.id)).toEqual(['b']);
    // 15 days out (day 14+) lands in "later", not "next week"
    expect(sections[2].events.map((e) => e.id)).toEqual(['c']);
  });

  it('buckets day 14 and later into "later"', () => {
    const ev = (id: string, date: string): MapEvent => ({ ...MOCK_MAP_EVENTS[0], id, date });
    const now = new Date('2026-07-06T09:00:00');
    const s = weekSections(
      [ev('a', '2026-07-07'), ev('b', '2026-07-15'), ev('c', '2026-07-20'), ev('d', '2026-11-23')],
      now
    );
    expect(s.map((x) => [x.key, x.events.map((e) => e.id)])).toEqual([
      ['thisWeek', ['a']],
      ['nextWeek', ['b']],
      ['later', ['c', 'd']],
    ]);
  });

  it('weekend: "tomorrow" stays in This week and is never filed under Next week', () => {
    const t = (k: string) => k;
    const sun = new Date('2026-01-11T12:00:00'); // a Sunday
    const tomorrow = '2026-01-12'; // Monday — would be a NEW calendar week
    // label says tomorrow…
    expect(formatEventWhen({ date: tomorrow, endDate: null, time: null }, 'en-US', t, sun)).toBe(
      'map.tomorrow'
    );
    // …and the bucket agrees: This week, not Next week (the old calendar bug)
    const sections = weekSections([{ ...MOCK_MAP_EVENTS[0], id: 'a', date: tomorrow }], sun);
    expect(sections[0].key).toBe('thisWeek');
  });
});

describe('dayGroups (RE-002)', () => {
  const NOW = new Date('2026-12-05T12:00:00');
  const at = (id: string, date: string, time: string | null, endDate: string | null = null) =>
    ({ ...MOCK_MAP_EVENTS[0]!, id, date, time, endDate }) as MapEvent;

  it('one group per day, soonest first, each day by time', () => {
    const groups = dayGroups(
      [at('c', '2026-12-09', null), at('b', '2026-12-08', '18:00'), at('a', '2026-12-08', '09:00')],
      NOW
    );
    expect(groups.map((g) => [g.day, g.events.map((e) => e.id)])).toEqual([
      ['2026-12-08', ['a', 'b']],
      ['2026-12-09', ['c']],
    ]);
  });

  it('a trip that started earlier is grouped under today', () => {
    const groups = dayGroups([at('trip', '2026-12-01', '10:00', '2026-12-20')], NOW);
    expect(groups[0]!.day).toBe('2026-12-05');
  });
});
