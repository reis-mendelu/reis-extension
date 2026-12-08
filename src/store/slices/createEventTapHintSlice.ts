import type { AppSlice } from '../types';
import { IndexedDBService } from '../../services/storage';
import { logError } from '../../utils/reportError';

const KEY = 'event_tap_hint_seen';

export interface EventTapHintSlice {
  /**
   * Whether the week's one-time "tap to see the event" bubble is done with
   * (RE-009): closed, or an event day tapped. null = not read yet, which never
   * shows it, so the bubble cannot flash at a student who has dismissed it.
   */
  eventTapHintSeen: boolean | null;
  /** Reads the flag once; later calls do nothing. */
  hydrateEventTapHint: () => Promise<void>;
  /** Once, ever, on this device: the state first, the write after it. */
  markEventTapHintSeen: () => void;
}

/**
 * The flag is local and only local (`meta.event_tap_hint_seen`): nothing about
 * it leaves the device. Both trees share it, so an extension and an app on the
 * same profile are separate devices and each shows the bubble once.
 */
export const createEventTapHintSlice: AppSlice<EventTapHintSlice> = (set, get) => {
  let reading: Promise<void> | null = null;
  return {
    eventTapHintSeen: null,
    hydrateEventTapHint: () => {
      reading ??= IndexedDBService.get('meta', KEY)
        .then((seen) => {
          // A tap that came first wins over a slow read.
          if (get().eventTapHintSeen === null) set({ eventTapHintSeen: seen === true });
        })
        .catch((err) => {
          // An unreadable flag is a missing one: the bubble shows, once more.
          logError('EventTapHintSlice.hydrate', err);
          if (get().eventTapHintSeen === null) set({ eventTapHintSeen: false });
        });
      return reading;
    },
    markEventTapHintSeen: () => {
      if (get().eventTapHintSeen === true) return;
      set({ eventTapHintSeen: true });
      IndexedDBService.set('meta', KEY, true).catch((err) =>
        logError('EventTapHintSlice.markSeen', err)
      );
    },
  };
};
