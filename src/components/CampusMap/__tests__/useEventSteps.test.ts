import { describe, it, expect } from 'vitest';
import { steppableEvents } from '../useEventSteps';
import type { MapEvent } from '../../../types/events';

/**
 * The order ‹ › and the swipe step through: the list's, soonest first, without
 * the rows that are only a link, except the one that is open (a venue's card
 * opens those too, and the open event must find its place: review on #874).
 */
const base = {
  url: '',
  endDate: null,
  time: null,
  location: 'Q01',
  imageUrl: null,
  organizerKey: 'mendelu',
  societyId: 'esn',
  coord: null,
  roomCode: null,
  venueKind: 'campus',
  category: 'party',
  subscribersOnly: false,
  description: 'Program',
} as unknown as MapEvent;
const ev = (id: string, date: string, extra: Partial<MapEvent> = {}) =>
  ({ ...base, id, title: id, date, ...extra }) as MapEvent;
// Only a link: no details beyond a safe URL, so its row opens the link.
const LINK_ONLY = ev('link', '2099-01-02', {
  url: 'https://example.com/e',
  description: null,
  location: null,
  venueKind: 'tba',
} as Partial<MapEvent>);

describe('steppableEvents', () => {
  it('orders soonest first', () => {
    const ids = steppableEvents([ev('b', '2099-01-03'), ev('a', '2099-01-01')], {}).map(
      (e) => e.id
    );
    expect(ids).toEqual(['a', 'b']);
  });

  it('keeps the open event even when its row would only be a link', () => {
    const events = [ev('a', '2099-01-01'), LINK_ONLY, ev('c', '2099-01-03')];
    const closed = steppableEvents(events, {}).map((e) => e.id);
    const open = steppableEvents(events, {}, 'link').map((e) => e.id);
    expect(open).toEqual(['a', 'link', 'c']);
    expect(closed).toEqual(['a', 'c']);
  });
});
