import type { AppSlice } from '../types';
import { HintService } from '../../services/hints/HintService';

/**
 * The calendar's one-time bubbles (RE-009):
 * - `event_tap`: "Klepni a uvidíš akci" at the week's first day with events;
 * - `calendar_event_click`: "Klepni na hodinu a uvidíš detail předmětu" at a
 *   lesson. The id is the one the extension's old first-lesson hotspot
 *   (CalendarHint) saved, so a student who dismissed that is not asked again.
 */
export type HintId = 'event_tap' | 'calendar_event_click';

export interface HintsSlice {
  /**
   * Whether each bubble is done with: closed, or done what it says. Missing =
   * not read yet, which never shows it, so a bubble cannot flash at a student
   * who has dismissed it.
   */
  hintSeen: Partial<Record<HintId, boolean>>;
  /** Reads a flag once; later calls do nothing. */
  hydrateHint: (id: HintId) => Promise<void>;
  /** Once, ever, on this device: the state first, the write after it. */
  markHintSeen: (id: HintId) => void;
}

/**
 * The flags are local and only local (HintService: `meta.hint_seen_<id>`), and
 * nothing about them leaves the device. Both trees share them; an extension
 * and an app are separate devices, so each shows a bubble once.
 */
export const createHintsSlice: AppSlice<HintsSlice> = (set, get) => {
  const reading = new Map<HintId, Promise<void>>();
  const put = (id: HintId, seen: boolean) => set({ hintSeen: { ...get().hintSeen, [id]: seen } });
  return {
    hintSeen: {},
    hydrateHint: (id) => {
      let read = reading.get(id);
      if (!read) {
        // An unreadable flag reads as unseen (HintService): the bubble shows
        // once more. A tap that came first wins over a slow read.
        read = HintService.isSeen(id).then((seen) => {
          if (get().hintSeen[id] === undefined) put(id, seen);
        });
        reading.set(id, read);
      }
      return read;
    },
    markHintSeen: (id) => {
      if (get().hintSeen[id] === true) return;
      put(id, true);
      void HintService.markSeen(id);
    },
  };
};
