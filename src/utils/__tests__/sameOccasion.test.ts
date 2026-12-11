import { describe, it, expect } from 'vitest';
import { mergeDuplicateEvents, dropDuplicatePosts } from '../sameOccasion';
import type { MapEvent } from '../../types/events';
import type { SpolekNotification } from '../../services/spolky/types';

const ev = (over: Partial<MapEvent>): MapEvent =>
  ({
    id: over.id ?? 'x',
    title: 'Svařák na podporu centra Tereza',
    date: '2026-12-15',
    endDate: null,
    time: '08:30',
    location: 'před Menzou X',
    societyId: 'usaf',
    category: 'social',
    venueKind: 'offcampus',
    ...over,
  }) as MapEvent;

describe('mergeDuplicateEvents', () => {
  it('two societies posting the same event become one, hosted by both', () => {
    const out = mergeDuplicateEvents([
      ev({ id: 'a', societyId: 'usaf' }),
      ev({ id: 'b', societyId: 'ldf' }),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]!.id).toBe('a');
    expect(out[0]!.societyId).toBe('usaf');
    expect(out[0]!.coHostIds).toEqual(['ldf']);
  });

  it('ignores case and spacing in the title and the place', () => {
    const out = mergeDuplicateEvents([
      ev({ id: 'a' }),
      ev({
        id: 'b',
        societyId: 'ldf',
        title: ' svařák na  podporu centra Tereza',
        location: 'Před menzou X ',
      }),
    ]);
    expect(out).toHaveLength(1);
  });

  it('a different time, day or place keeps them apart', () => {
    const out = mergeDuplicateEvents([
      ev({ id: 'a' }),
      ev({ id: 'b', societyId: 'ldf', time: '17:00' }),
      ev({ id: 'c', societyId: 'zf', date: '2026-12-16' }),
      ev({ id: 'd', societyId: 'pef', location: 'Budova Q' }),
    ]);
    expect(out.map((e) => e.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(out.every((e) => !e.coHostIds)).toBe(true);
  });

  it('the same society twice is one event with no co-host', () => {
    const out = mergeDuplicateEvents([ev({ id: 'a' }), ev({ id: 'b' })]);
    expect(out).toHaveLength(1);
    expect(out[0]!.coHostIds).toBeUndefined();
  });

  it('keeps the order and leaves the input alone', () => {
    const input = [
      ev({ id: 'x', title: 'Karaoke' }),
      ev({ id: 'a' }),
      ev({ id: 'b', societyId: 'ldf' }),
    ];
    const out = mergeDuplicateEvents(input);
    expect(out.map((e) => e.id)).toEqual(['x', 'a']);
    expect(input[1]!.coHostIds).toBeUndefined();
  });
});

const post = (over: Partial<SpolekNotification>): SpolekNotification => ({
  id: 'p',
  associationId: 'usaf',
  title: 'Svařák na podporu centra Tereza',
  body: '',
  createdAt: '2026-12-05T11:46:10Z',
  expiresAt: '2026-12-16T00:00:00Z',
  startsAt: '2026-12-15',
  time: '08:30',
  location: 'před Menzou X',
  priority: 'normal',
  ...over,
});

describe('dropDuplicatePosts', () => {
  it('Novinky keeps one row for an event two societies posted', () => {
    const out = dropDuplicatePosts([post({ id: 'a' }), post({ id: 'b', associationId: 'ldf' })]);
    expect(out.map((n) => n.id)).toEqual(['a']);
  });

  it('never merges a row with no start day (IS notices, academic rows)', () => {
    const out = dropDuplicatePosts([
      post({ id: 'a', startsAt: undefined }),
      post({ id: 'b', startsAt: undefined }),
    ]);
    expect(out).toHaveLength(2);
  });
});
