import type { AppSlice } from '../types';
import { IndexedDBService } from '../../services/storage';
import { recordHistory, type FeedSource, type HistoryEntry } from '../../utils/novinky/timeline';

export interface NovinkyHistorySlice {
  /** Novinky's last 30 days, newest first (utils/novinky/timeline). Device only. */
  novinkyHistory: HistoryEntry[];
  novinkyHistoryReady: boolean;
  hydrateNovinkyHistory: () => Promise<void>;
  /**
   * Notes today's rows: new ones arrive now, known ones keep their arrival.
   * `postsLoaded` says the society feed has answered; until it first has on
   * this device, posts are dated by publication (utils/novinky/timeline).
   */
  recordNovinkyHistory: (live: FeedSource[], postsLoaded: boolean) => void;
}

const KEY = 'novinky_history';
const SEEDED_KEY = 'novinky_posts_seeded';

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
export const createNovinkyHistorySlice: AppSlice<NovinkyHistorySlice> = (set, get) => {
  // A write that failed is retried at the next recording, even one that
  // changes nothing: memory moved on, and without this the disk never would.
  let unsaved = false;
  // When the society feed first answered on this device (null: not yet). Kept
  // apart from the rows (meta.novinky_posts_seeded), which cannot tell an
  // empty first feed or expired posts from a feed that never loaded.
  let seededAt: number | null = null;
  let seededUnsaved = false;
  return {
    novinkyHistory: [],
    novinkyHistoryReady: false,

    hydrateNovinkyHistory: async () => {
      let stored: unknown;
      let flag: unknown;
      try {
        [stored, flag] = await Promise.all([
          IndexedDBService.get('meta', KEY),
          IndexedDBService.get('meta', SEEDED_KEY),
        ]);
      } catch {
        // Unread is not empty: recording now would write today's rows over
        // the saved history. Stay off; the next launch reads it again.
        return;
      }
      seededAt = typeof flag === 'number' ? flag : null;
      set({ novinkyHistory: isHistory(stored) ? stored : [], novinkyHistoryReady: true });
    },

    recordNovinkyHistory: (live, postsLoaded) => {
      if (!get().novinkyHistoryReady) return;
      const next = recordHistory(get().novinkyHistory, live, get().now.getTime(), seededAt);
      if (next) set({ novinkyHistory: next });
      if (postsLoaded && seededAt === null) {
        seededAt = get().now.getTime();
        seededUnsaved = true;
      }
      if (seededUnsaved) {
        seededUnsaved = false;
        IndexedDBService.set('meta', SEEDED_KEY, seededAt).catch(() => {
          seededUnsaved = true;
        });
      }
      if (!next && !unsaved) return;
      unsaved = false;
      IndexedDBService.set('meta', KEY, next ?? get().novinkyHistory).catch(() => {
        unsaved = true;
      });
    },
  };
};
