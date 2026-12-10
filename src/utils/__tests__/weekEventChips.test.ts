import { describe, it, expect } from 'vitest';
import { weekEventChips } from '../weekEventChips';
import type { MapEvent } from '../../types/events';

const ev = (id: string, date: string, endDate: string | null = null) =>
  ({ id, title: id, date, endDate }) as MapEvent;

const days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
const byDayOf = (map: Record<string, MapEvent[]>) =>
  new Map(days.map((iso) => [iso, map[iso] ?? []]));

describe('weekEventChips', () => {
  it('gives a one-event day its own tag and an empty day none', () => {
    const svarak = ev('svarak', '2026-12-15');
    const slots = weekEventChips(days, byDayOf({ '2026-12-15': [svarak] }));
    expect(slots.map((s) => s.kind)).toEqual(['none', 'chip', 'none', 'none', 'none']);
    expect(slots[1]).toEqual({ kind: 'chip', events: [svarak], span: 1, endIso: '2026-12-15' });
  });

  it('runs one multi-day event across its days as one tag', () => {
    const trip = ev('trip', '2026-12-16', '2026-12-18');
    const slots = weekEventChips(
      days,
      byDayOf({ '2026-12-16': [trip], '2026-12-17': [trip], '2026-12-18': [trip] })
    );
    expect(slots.map((s) => s.kind)).toEqual(['none', 'none', 'chip', 'covered', 'covered']);
    expect(slots[2]).toEqual({ kind: 'chip', events: [trip], span: 3, endIso: '2026-12-18' });
  });

  it('breaks the run on a day that has something else as well', () => {
    const trip = ev('trip', '2026-12-14', '2026-12-16');
    const party = ev('party', '2026-12-15');
    const slots = weekEventChips(
      days,
      byDayOf({ '2026-12-14': [trip], '2026-12-15': [party, trip], '2026-12-16': [trip] })
    );
    expect(slots.map((s) => (s.kind === 'chip' ? `${s.events.length}x${s.span}` : s.kind))).toEqual(
      ['1x1', '2x1', '1x1', 'none', 'none']
    );
  });

  it('does not run two different one-event days together', () => {
    const a = ev('a', '2026-12-14');
    const b = ev('b', '2026-12-15');
    const slots = weekEventChips(days, byDayOf({ '2026-12-14': [a], '2026-12-15': [b] }));
    expect(slots.slice(0, 2)).toEqual([
      { kind: 'chip', events: [a], span: 1, endIso: '2026-12-14' },
      { kind: 'chip', events: [b], span: 1, endIso: '2026-12-15' },
    ]);
  });
});
