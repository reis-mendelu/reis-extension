import type { IsPageId } from '../types/messages/base';

/**
 * What one sync run learned about each core IS page: read, or answered with a
 * page reIS could not read (UIS spec §4). A page not fetched this run (a TTL
 * skip, a network failure, a lapsed session) is not in it, so the app keeps
 * whatever it knew before.
 */
export function createUnreadableRun() {
  const seen: Partial<Record<IsPageId, boolean>> = {};
  return {
    /** The callback a fetcher calls when the page is one reIS cannot read. */
    onUnreadable: (page: IsPageId) => () => {
      seen[page] = true;
    },
    /** The page answered and was understood (an empty answer included). */
    read: (page: IsPageId) => {
      if (seen[page] !== true) seen[page] = false;
    },
    /** For the final update; nothing when the run learned nothing. */
    message: (): { unreadable?: Partial<Record<IsPageId, boolean>> } =>
      Object.keys(seen).length > 0 ? { unreadable: { ...seen } } : {},
  };
}
