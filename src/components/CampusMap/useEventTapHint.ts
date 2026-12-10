import { useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';

/**
 * Whether the one-time bubble shows, pointing at `anchorIso`'s pill: only
 * once the flag is read and false, and only in a week that has an event day.
 * Opening a day's events marks it too (`markHintSeen('event_tap')`), so the
 * bubble goes the first time the student does what it says.
 *
 * After the lesson bubble (Dominik, 9 Dec: a seminar matters more than a
 * party): while `afterLesson` (useLessonTapHint's `pending`), it waits.
 */
export function useEventTapHint(anchorIso: string | null, afterLesson = false) {
  const seen = useAppStore((s) => s.hintSeen.event_tap);
  const hydrate = useAppStore((s) => s.hydrateHint);
  const mark = useAppStore((s) => s.markHintSeen);
  // The store reads the flag, once; nothing is read before a week has events.
  useEffect(() => {
    if (anchorIso) void hydrate('event_tap');
  }, [anchorIso, hydrate]);
  return {
    show: seen === false && anchorIso !== null && !afterLesson,
    dismiss: () => mark('event_tap'),
  };
}
