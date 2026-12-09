import { useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';
import type { BlockLesson } from '../../types/calendarTypes';
import { lessonHintKey } from './hintLesson';

/**
 * Whether the one-time lesson bubble (RE-009 variant A) shows, and at which
 * lessons it may point (hintLessons, the preferred first).
 *
 * After the event bubble, never beside it (Elijah: "ukáže se, až zmizí ta
 * první"): while this week has a day with events and that bubble is not done
 * with, or not read yet, this one waits. A week with no events does not hold
 * it back, or a student with no societies around would never see it.
 *
 * Opening a lesson marks it too (`markHintSeen('calendar_event_click')`).
 */
export function useLessonTapHint(lessons: readonly BlockLesson[], firstEventIso: string | null) {
  const seen = useAppStore((s) => s.hintSeen.calendar_event_click);
  const eventSeen = useAppStore((s) => s.hintSeen.event_tap);
  const hydrate = useAppStore((s) => s.hydrateHint);
  const mark = useAppStore((s) => s.markHintSeen);
  const keys = lessons.map(lessonHintKey);
  const any = keys.length > 0;
  useEffect(() => {
    if (any) void hydrate('calendar_event_click');
  }, [any, hydrate]);
  const eventFirst = firstEventIso !== null && eventSeen !== true;
  return {
    anchorKeys: seen === false && !eventFirst ? keys : [],
    dismiss: () => mark('calendar_event_click'),
  };
}
