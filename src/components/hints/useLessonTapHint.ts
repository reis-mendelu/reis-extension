import { useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';
import type { BlockLesson } from '../../types/calendarTypes';
import { lessonHintKey } from './hintLesson';

/**
 * Whether the one-time lesson bubble (RE-009 variant A) shows, and at which
 * lessons it may point (hintLessons, the preferred first).
 *
 * It comes FIRST, before the event bubble (Dominik, 9 Dec): a seminar matters
 * more to a student's studies than a society's party. `pending` says it is
 * still to come, or not read yet, and holds the event bubble back
 * (useEventTapHint), so the two never show together.
 *
 * Opening a lesson marks it too (`markHintSeen('calendar_event_click')`).
 */
export function useLessonTapHint(lessons: readonly BlockLesson[]) {
  const seen = useAppStore((s) => s.hintSeen.calendar_event_click);
  const hydrate = useAppStore((s) => s.hydrateHint);
  const mark = useAppStore((s) => s.markHintSeen);
  const keys = lessons.map(lessonHintKey);
  const any = keys.length > 0;
  useEffect(() => {
    if (any) void hydrate('calendar_event_click');
  }, [any, hydrate]);
  return {
    anchorKeys: seen === false ? keys : [],
    /** This week has a lesson to point at and the bubble is not done with. */
    pending: any && seen !== true,
    dismiss: () => mark('calendar_event_click'),
  };
}
