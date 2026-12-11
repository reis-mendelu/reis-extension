import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useAppStore } from '../../useAppStore';
import { IndexedDBService } from '../../../services/storage';

const live = [
  {
    kind: 'alert' as const,
    alert: { id: 'p', type: 'zaznamnik-points' as const, title: 'Statistika', body: 'Test 2: 8' },
  },
];

describe('Novinky history', () => {
  afterEach(() => vi.restoreAllMocks());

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
    useAppStore.getState().recordNovinkyHistory(live, false);
    expect(useAppStore.getState().novinkyHistory).toEqual([]);
    expect(set).not.toHaveBeenCalledWith('meta', 'novinky_history', expect.anything());
  });

  it('keeps it on the device, in meta.novinky_history', async () => {
    vi.spyOn(IndexedDBService, 'get').mockResolvedValue(undefined);
    const set = vi.spyOn(IndexedDBService, 'set').mockResolvedValue(undefined as never);
    await useAppStore.getState().hydrateNovinkyHistory();
    useAppStore.getState().recordNovinkyHistory(live, false);
    expect(useAppStore.getState().novinkyHistory.map((e) => e.key)).toEqual(['a:p']);
    expect(set).toHaveBeenCalledWith('meta', 'novinky_history', expect.any(Array));
  });

  // Unread is not empty: recording would write today's rows over the saved
  // history, so a failed read leaves recording off.
  it('a failed read leaves recording off', async () => {
    vi.spyOn(IndexedDBService, 'get').mockRejectedValue(new Error('blocked'));
    const set = vi.spyOn(IndexedDBService, 'set');
    await useAppStore.getState().hydrateNovinkyHistory();
    useAppStore.getState().recordNovinkyHistory(live, false);
    expect(useAppStore.getState().novinkyHistoryReady).toBe(false);
    expect(set).not.toHaveBeenCalledWith('meta', 'novinky_history', expect.anything());
  });

  it('a failed write is tried again at the next recording, even with nothing new', async () => {
    vi.spyOn(IndexedDBService, 'get').mockResolvedValue(undefined);
    const set = vi
      .spyOn(IndexedDBService, 'set')
      .mockRejectedValueOnce(new Error('quota'))
      .mockResolvedValue(undefined as never);
    await useAppStore.getState().hydrateNovinkyHistory();
    useAppStore.getState().recordNovinkyHistory(live, false);
    await Promise.resolve();
    await Promise.resolve();
    useAppStore.getState().recordNovinkyHistory(live, false);
    const writes = set.mock.calls.filter((c) => c[1] === 'novinky_history');
    expect(writes).toHaveLength(2);
    useAppStore.getState().recordNovinkyHistory(live, false);
    expect(set.mock.calls.filter((c) => c[1] === 'novinky_history')).toHaveLength(2);
  });

  // Posts are dated by publication until the society feed first answers on
  // this device, an empty answer included, and never again after it.
  describe('first society-feed load', () => {
    const post = (id: string) => ({
      kind: 'notification' as const,
      notification: {
        id,
        title: id,
        body: '',
        createdAt: '2026-12-01T10:00:00Z',
        expiresAt: '2026-12-31',
        priority: 'normal',
      } as never,
    });
    const PUBLISHED = Date.parse('2026-12-01T10:00:00Z');
    const arrival = (key: string) =>
      useAppStore.getState().novinkyHistory.find((e) => e.key === key)?.firstSeenAt;
    const now = () => useAppStore.getState().now.getTime();

    const hydrate = async (flag: unknown) => {
      vi.spyOn(IndexedDBService, 'get').mockImplementation((async (_s: string, key: string) =>
        key === 'novinky_posts_seeded' ? flag : undefined) as never);
      const set = vi.spyOn(IndexedDBService, 'set').mockResolvedValue(undefined as never);
      await useAppStore.getState().hydrateNovinkyHistory();
      return set;
    };

    it('an IS row recorded before the feed answers does not end it', async () => {
      await hydrate(undefined);
      useAppStore.getState().recordNovinkyHistory(live, false);
      useAppStore.getState().recordNovinkyHistory([...live, post('a')], true);
      expect(arrival('n:a')).toBe(PUBLISHED);
    });

    it('an empty first feed ends it, and remembers that on the device', async () => {
      const set = await hydrate(undefined);
      useAppStore.getState().recordNovinkyHistory(live, true);
      expect(set).toHaveBeenCalledWith('meta', 'novinky_posts_seeded', true);
      useAppStore.getState().recordNovinkyHistory([...live, post('b')], true);
      expect(arrival('n:b')).toBe(now());
    });

    it('a device that has seen the feed before dates new posts by now', async () => {
      await hydrate(true);
      useAppStore.getState().recordNovinkyHistory([post('c')], true);
      expect(arrival('n:c')).toBe(now());
    });
  });

  // Posts that reach the list after the first feed are new to the student,
  // whenever they were published: an event entering the Novinky week later.
  it('a post that reaches the list after the first feed arrives now', async () => {
    vi.spyOn(IndexedDBService, 'get').mockResolvedValue(undefined);
    vi.spyOn(IndexedDBService, 'set').mockResolvedValue(undefined as never);
    await useAppStore.getState().hydrateNovinkyHistory();
    useAppStore.getState().recordNovinkyHistory(live, true);
    const later = {
      kind: 'notification' as const,
      notification: {
        id: 'week',
        title: 'week',
        body: '',
        createdAt: '2026-11-20T10:00:00Z',
        expiresAt: '2026-12-31',
        priority: 'normal',
      } as never,
    };
    useAppStore.getState().recordNovinkyHistory([...live, later], true);
    const e = useAppStore.getState().novinkyHistory.find((x) => x.key === 'n:week');
    expect(e?.firstSeenAt).toBe(useAppStore.getState().now.getTime());
  });
});
