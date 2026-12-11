import { describe, it, expect } from 'vitest';
import { eventsOnDay, timeOnDay, eventStartDays } from '../dayEvents';
import { clock } from '../../components/CampusMap/eventWhen';
import type { MapEvent } from '../../types/events';

const ev = (over: Partial<MapEvent>): MapEvent =>
  ({
    id: over.id ?? 'x',
    title: over.title ?? 'Akce',
    date: '2026-12-08',
    endDate: null,
    time: null,
    societyId: 'esn',
    category: 'party',
    venueKind: 'campus',
    ...over,
  }) as MapEvent;

describe('eventsOnDay', () => {
  it('a one-day event is on its date only', () => {
    const e = ev({ id: 'a' });
    expect(eventsOnDay([e], '2026-12-08')).toEqual([e]);
    expect(eventsOnDay([e], '2026-12-09')).toEqual([]);
  });

  it('a multi-day event is on every day from date to end date', () => {
    const trip = ev({ id: 't', date: '2026-12-07', endDate: '2026-12-09' });
    expect(
      ['06', '07', '08', '09', '10'].map((d) => eventsOnDay([trip], `2026-12-${d}`).length)
    ).toEqual([0, 1, 1, 1, 0]);
  });

  // A collection drive open for weeks took the whole event row of every week
  // it ran (FRRMS, 25. 11.–18. 12.). Past three days it is on its first day
  // only; its card still says until when, and the map and Novinky keep it.
  it('an event longer than three days is on its first day only', () => {
    const drive = ev({ id: 'd', date: '2026-11-25', endDate: '2026-12-18' });
    expect(eventsOnDay([drive], '2026-11-25')).toEqual([drive]);
    expect(eventsOnDay([drive], '2026-11-26')).toEqual([]);
    expect(eventsOnDay([drive], '2026-12-18')).toEqual([]);
    const four = ev({ id: 'f', date: '2026-12-07', endDate: '2026-12-10' });
    expect(eventsOnDay([four], '2026-12-08')).toEqual([]);
  });

  it('an end date before the start counts as the start day only', () =>
    expect(eventsOnDay([ev({ endDate: '2026-12-01' })], '2026-12-08')).toHaveLength(1));

  it('earliest start first, untimed after the timed ones', () => {
    const late = ev({ id: 'late', time: '18:00' });
    const early = ev({ id: 'early', time: '09:00' });
    const none = ev({ id: 'none', title: 'A' });
    expect(eventsOnDay([none, late, early], '2026-12-08').map((e) => e.id)).toEqual([
      'early',
      'late',
      'none',
    ]);
  });
});

describe('timeOnDay', () => {
  it('the start time on the first day', () =>
    expect(timeOnDay({ date: '2026-12-08', time: '10:00' }, '2026-12-08')).toBe('10:00'));
  it('nothing on a later day of a trip', () =>
    expect(timeOnDay({ date: '2026-12-07', time: '10:00' }, '2026-12-08')).toBeNull());
  it('nothing without a time', () =>
    expect(timeOnDay({ date: '2026-12-08', time: null }, '2026-12-08')).toBeNull());
});

it('the clock drops the leading zero', () => {
  expect(clock('09:00')).toBe('9:00');
  expect(clock('17:30')).toBe('17:30');
});

it('eventStartDays is each event’s first day only', () => {
  const days = eventStartDays([
    ev({ id: 'a', date: '2026-12-12' }),
    ev({ id: 'b', date: '2026-11-25', endDate: '2026-12-18' }),
  ]);
  expect([...days].sort()).toEqual(['2026-11-25', '2026-12-12']);
});
