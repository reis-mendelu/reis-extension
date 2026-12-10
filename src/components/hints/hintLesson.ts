import type { BlockLesson } from '../../types/calendarTypes';

const hours = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h as number) + (m as number) / 60;
};

const byStart = (lessons: BlockLesson[]): BlockLesson[] =>
  [...lessons].sort((a, b) => a.startTime.localeCompare(b.startTime));

/** What a lesson block carries as `data-lesson-block`, and the hint points at. */
export const lessonHintKey = (l: BlockLesson): string => `${l.date}:${l.id}`;

/**
 * The lessons the one-time lesson bubble (RE-009 variant A) may point at, the
 * preferred first, on both trees. Only lessons that open their subject: an own
 * event, a library booking and a society event open something else.
 *
 * The order: a lesson running right now, then the rest of today, then each
 * next drawn day from its first lesson, wrapping inside the week, and today's
 * past lessons last. The bubble takes the first with room around it
 * (placeHint). `dayCount` is the number of columns drawn, so a Saturday lesson
 * is one only while Saturday is.
 */
export function hintLessons(
  lessonsByDay: readonly BlockLesson[][],
  todayIndex: number,
  dayCount: number,
  now: Date
): BlockLesson[] {
  const opensSubject = (day: number) =>
    byStart((lessonsByDay[day] ?? []).filter((l) => !l.isCustom && !l.customEventId));
  const at = now.getHours() + now.getMinutes() / 60;
  if (todayIndex < 0 || todayIndex >= dayCount) {
    return Array.from({ length: dayCount }, (_, i) => opensSubject(i)).flat();
  }
  const today = opensSubject(todayIndex);
  const running = today.filter((l) => at >= hours(l.startTime) && at <= hours(l.endTime));
  const later = today.filter((l) => hours(l.startTime) > at);
  const past = today.filter((l) => hours(l.endTime) < at);
  const next = Array.from({ length: dayCount - 1 }, (_, i) =>
    opensSubject((todayIndex + 1 + i) % dayCount)
  ).flat();
  return [...running, ...later, ...next, ...past];
}
