import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useAppStore } from '../../useAppStore';
import { IndexedDBService } from '../../../services/storage';

const live = [
  {
    kind: 'alert' as const,
    alert: { id: 'p', type: 'zaznamnik-points' as const, title: 'Statistika', body: 'Test 2: 8' },
  },
];

describe('Novinky history', () => {
  beforeEach(() => {
    useAppStore.setState({
      novinkyHistory: [],
      novinkyHistoryReady: false,
      now: new Date(2026, 11, 10, 15, 0),
    } as never);
  });

  // Recorded before the saved history is read, today's rows would pass for
  // the first ever and be written over what the device remembers.
  it('records nothing until the saved history is read', () => {
    const set = vi.spyOn(IndexedDBService, 'set');
    useAppStore.getState().recordNovinkyHistory(live);
    expect(useAppStore.getState().novinkyHistory).toEqual([]);
    expect(set).not.toHaveBeenCalledWith('meta', 'novinky_history', expect.anything());
  });

  it('keeps it on the device, in meta.novinky_history', async () => {
    vi.spyOn(IndexedDBService, 'get').mockResolvedValue(undefined);
    const set = vi.spyOn(IndexedDBService, 'set').mockResolvedValue(undefined as never);
    await useAppStore.getState().hydrateNovinkyHistory();
    useAppStore.getState().recordNovinkyHistory(live);
    expect(useAppStore.getState().novinkyHistory.map((e) => e.key)).toEqual(['a:p']);
    expect(set).toHaveBeenCalledWith('meta', 'novinky_history', expect.any(Array));
  });
});
