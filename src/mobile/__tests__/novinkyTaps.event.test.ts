import { describe, it, expect, beforeEach, vi } from 'vitest';

const { openExternal } = vi.hoisted(() => ({ openExternal: vi.fn() }));
vi.mock('../openExternal', () => ({ openExternal }));
const track = vi.hoisted(() => vi.fn());
vi.mock('../../api/featureUsage', () => ({ trackFeatureSignal: track }));

import { useAppStore } from '../../store/useAppStore';
import { openNovinkyFromNotification } from '../novinkyTaps';
import { NOVINKY_KIND } from '../novinkyPost';
import { MOCK_MAP_EVENTS } from '../../components/CampusMap/__tests__/fixtures/mockMapEvents';

// RE-004: a notification about one event opens that event's card, the way
// tapping its row in Novinky does (useOpenNotification); a batch opens Novinky.
const EVENT = MOCK_MAP_EVENTS[1]!;
const tap = (extra: Record<string, unknown>) =>
  openNovinkyFromNotification({ kind: NOVINKY_KIND, group: 'societies', ...extra });

describe('tapping a society notification', () => {
  beforeEach(() => {
    openExternal.mockReset();
    track.mockClear();
    useAppStore.setState({
      mobileSheets: [],
      mobileTab: 'calendar',
      mapSelection: null,
      mapEvents: [EVENT],
      mapEventsLoaded: true,
    } as never);
  });

  it('one event: its card on the map', async () => {
    await tap({ eventId: EVENT.id });
    const s = useAppStore.getState();
    expect(s.mobileTab).toBe('map');
    expect(s.mapSelection).toMatchObject({ kind: 'event', event: { id: EVENT.id } });
    expect(s.mobileSheets).toEqual([]);
    // An event opened on the map from outside it (spec 2026-12-10), never which.
    expect(track.mock.calls.map(([x]) => x)).toEqual(['map_from_event', 'map_event_opened']);
  });

  it('waits for the map feed when it has not loaded yet', async () => {
    const loadMapEvents = vi.fn(async () => {
      useAppStore.setState({ mapEvents: [EVENT], mapEventsLoaded: true } as never);
    });
    useAppStore.setState({ mapEvents: [], mapEventsLoaded: false, loadMapEvents } as never);
    await tap({ eventId: EVENT.id });
    expect(loadMapEvents).toHaveBeenCalled();
    expect(useAppStore.getState().mapSelection).toMatchObject({ event: { id: EVENT.id } });
  });

  it('an event gone since it was posted: Novinky', async () => {
    await tap({ eventId: 'gone' });
    expect(useAppStore.getState().mobileSheets.at(-1)).toMatchObject({ kind: 'notifications' });
    expect(useAppStore.getState().mapSelection).toBeNull();
    // Nothing reached the map, so nothing is counted as opened there.
    expect(track).not.toHaveBeenCalled();
  });

  it('a batch: Novinky', async () => {
    await tap({ eventId: null });
    expect(useAppStore.getState().mobileSheets.at(-1)).toMatchObject({ kind: 'notifications' });
  });
});
