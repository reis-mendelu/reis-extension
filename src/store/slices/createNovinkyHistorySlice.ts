import type { AppSlice } from '../types';
import { IndexedDBService } from '../../services/storage';
import { recordHistory, type FeedSource, type HistoryEntry } from '../../utils/novinky/timeline';

export interface NovinkyHistorySlice {
  /** Novinky's last 30 days, newest first (utils/novinky/timeline). Device only. */
  novinkyHistory: HistoryEntry[];
  novinkyHistoryReady: boolean;
  hydrateNovinkyHistory: () => Promise<void>;
  /** Notes today's rows: new ones arrive now, known ones keep their arrival. */
  recordNovinkyHistory: (live: FeedSource[]) => void;
}

const KEY = 'novinky_history';

const isHistory = (v: unknown): v is HistoryEntry[] =>
  Array.isArray(v) &&
  v.every(
    (e) =>
      !!e &&
      typeof e === 'object' &&
      typeof (e as HistoryEntry).key === 'string' &&
      typeof (e as HistoryEntry).firstSeenAt === 'number' &&
      !!(e as HistoryEntry).source
  );

/**
 * `meta.novinky_history` in IndexedDB, on this device and nowhere else; a
 * sign-out's `clearAll` takes it with the rest of the student's data. Nothing
 * is recorded until the saved history is read, or the first recording would
 * take today's rows for the first ever and date every post by publication.
 */
export const createNovinkyHistorySlice: AppSlice<NovinkyHistorySlice> = (set, get) => ({
  novinkyHistory: [],
  novinkyHistoryReady: false,

  hydrateNovinkyHistory: async () => {
    let stored: unknown;
    try {
      stored = await IndexedDBService.get('meta', KEY);
    } catch {
      stored = undefined;
    }
    set({ novinkyHistory: isHistory(stored) ? stored : [], novinkyHistoryReady: true });
  },

  recordNovinkyHistory: (live) => {
    if (!get().novinkyHistoryReady) return;
    const next = recordHistory(get().novinkyHistory, live, get().now.getTime());
    if (!next) return;
    set({ novinkyHistory: next });
    void IndexedDBService.set('meta', KEY, next).catch(() => {});
  },
});
