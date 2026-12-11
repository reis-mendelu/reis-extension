import type { BlockLesson } from '../types/calendarTypes';
import type { ExamSubject } from '../types/exams';
import { parseDate } from './date';

/** Used only when IS Mendelu doesn't publish a length for the term. */
const DEFAULT_EXAM_MINUTES = 90;

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Every term the student is registered for, as the lesson shape every
 * calendar view already lays out and sorts (`isExam` marks it).
 *
 * Extracted from `useCalendarData`, where it was inlined, and that is why the
 * phone never showed a registered exam: `CalendarScreen` built its day from the
 * timetable and the student's own events, so an exam was on the Zkoušky tab
 * and nowhere in Kalendář. Both trees import this directly, so the two
 * calendars cannot disagree about where and how long an exam is.
 */
export function examsToLessons(exams: readonly ExamSubject[] | null | undefined): BlockLesson[] {
  const lessons: BlockLesson[] = [];
  for (const subject of exams ?? []) {
    for (const section of subject.sections) {
      const term = section.registeredTerm;
      if (section.status !== 'registered' || !term) continue;
      const start = parseDate(term.date, term.time);
      // "Délka trvání akce" from the term detail page, attached during sync
      // (services/sync/examDurations.ts). IS omits it on some terms and the
      // fetch can fail, so keep the historical 90-minute assumption as the
      // fallback rather than inventing a different one.
      const end = new Date(
        start.getTime() + (term.durationMinutes ?? DEFAULT_EXAM_MINUTES) * 60000
      );
      const location = term.room || 'Unknown';
      const teacher = term.teacher || 'Unknown';
      const examEvent = {
        id: section.id,
        subjectCode: subject.code,
        title: `${subject.name} - ${section.name}`,
        start,
        location,
        durationMinutes: term.durationMinutes,
        meta: { teacher, teacherId: term.teacherId || '' },
      };
      lessons.push({
        id: `exam-${section.id}-${start}`,
        date: `${start.getFullYear()}${pad(start.getMonth() + 1)}${pad(start.getDate())}`,
        startTime: `${pad(start.getHours())}:${pad(start.getMinutes())}`,
        endTime: `${pad(end.getHours())}:${pad(end.getMinutes())}`,
        courseCode: subject.code,
        courseName: examEvent.title,
        room: location,
        roomStructured: { name: location, id: '' },
        teachers: [{ fullName: teacher, shortName: teacher, id: examEvent.meta.teacherId }],
        isExam: true,
        examEvent,
        isConsultation: 'false',
        studyId: '',
        facultyCode: '',
        isDefaultCampus: 'true',
        courseId: '',
        campus: '',
        isSeminar: 'false',
        periodId: '',
      } as BlockLesson);
    }
  }
  return lessons;
}
