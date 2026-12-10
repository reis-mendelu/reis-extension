import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const { track, openExternal } = vi.hoisted(() => ({ track: vi.fn(), openExternal: vi.fn() }));
vi.mock('../../api/featureUsage', () => ({ trackFeatureSignal: track }));
vi.mock('../../mobile/openExternal', () => ({ openExternal }));
vi.mock('../../services/spolky', () => ({ trackNotificationClick: vi.fn() }));

import { useOpenNotification } from '../useOpenNotification';
import { useAppStore } from '../../store/useAppStore';
import { MOCK_MAP_EVENTS } from '../../components/CampusMap/__tests__/fixtures/mockMapEvents';
import type { SpolekNotification } from '../../services/spolky';

/**
 * A Novinky row that opens its event on the map, on both trees (the phone's
 * sheet and the extension's bell share this hook): `map_from_event` and
 * `map_event_opened` (spec 2026-12-10), THAT one was opened, never which.
 */
const EVENT = MOCK_MAP_EVENTS[1]!;
const row = (over: Partial<SpolekNotification> = {}): SpolekNotification => ({
  id: EVENT.id,
  associationId: 'supef',
  title: 't',
  body: '',
  createdAt: '2026-12-01T00:00:00Z',
  expiresAt: '2026-12-31T00:00:00Z',
  priority: 'normal',
  ...over,
});

describe('useOpenNotification counters', () => {
  beforeEach(() => {
    track.mockClear();
    useAppStore.setState({
      mapEvents: [EVENT],
      mapEventsLoaded: true,
      mapSelection: null,
    } as never);
  });

  it("counts a row that opens its event's card on the map", async () => {
    const showMap = vi.fn();
    const { result } = renderHook(() => useOpenNotification({ onClose: vi.fn(), showMap }));
    await act(() => result.current.openNotification(row()));
    expect(showMap).toHaveBeenCalled();
    expect(track.mock.calls.map(([s]) => s)).toEqual(['map_from_event', 'map_event_opened']);
  });

  it('counts nothing for an academic row, which goes to its link', async () => {
    const { result } = renderHook(() =>
      useOpenNotification({ onClose: vi.fn(), showMap: vi.fn() })
    );
    await act(() =>
      result.current.openNotification(
        row({ id: 'a1', associationId: 'academic_x', link: 'https://is.mendelu.cz' })
      )
    );
    expect(track).not.toHaveBeenCalled();
  });
});
