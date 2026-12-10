import { describe, it, expect, beforeEach } from 'vitest';
import { useAppStore } from '../../useAppStore';
import type { MapEvent } from '../../../types/events';

/**
 * Back through the phone map's events, one level at a time (map walkthrough,
 * 9 December 2026): Back from an event reached from a pin used to open the
 * whole list, and from the list it could never return to the card.
 */
const EVENT = {
  id: 'e1',
  title: 'Kvíz',
  date: '2099-01-01',
  societyId: 'esn',
} as MapEvent;
const s = () => useAppStore.getState();
const selected = () => s().mapSelection?.kind === 'event';

beforeEach(() => {
  useAppStore.setState({
    mapEvents: [EVENT],
    mapSelection: null,
    mapEventsOpen: false,
    mapEventExpanded: false,
  } as never);
});

describe('mapEventsBack', () => {
  it('card → map', () => {
    s().focusEventById('e1');
    expect(s().mapEventsBack()).toBe(true);
    expect(selected()).toBe(false);
  });

  it('a card tapped open → the card, then the map', () => {
    s().focusEventById('e1');
    s().setMapEventExpanded(true);
    expect(s().mapEventsBack()).toBe(true);
    expect(s().mapEventExpanded).toBe(false);
    expect(selected()).toBe(true);
    expect(s().mapEventsBack()).toBe(true);
    expect(selected()).toBe(false);
  });

  it('an event from the list → the list, then the map', () => {
    s().setMapEventsOpen(true);
    s().focusEventById('e1', { fly: true });
    expect(s().mapEventsBack()).toBe(true);
    expect(selected()).toBe(false);
    expect(s().mapEventsOpen).toBe(true);
    expect(s().mapEventsBack()).toBe(true);
    expect(s().mapEventsOpen).toBe(false);
  });

  it('nothing open: nothing to step back from', () => {
    expect(s().mapEventsBack()).toBe(false);
  });
});
