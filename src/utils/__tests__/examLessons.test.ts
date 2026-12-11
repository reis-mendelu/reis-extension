import { describe, it, expect } from 'vitest';
import { examsToLessons } from '../examLessons';
import type { ExamSubject } from '../../types/exams';

/**
 * A registered exam as a calendar block. Both calendars read it from here: the
 * extension's week grid (useCalendarData) and the phone's Den and Týden
 * (CalendarScreen). The phone used to build its day from the timetable alone,
 * so a student who signed up for a term saw it in the extension and nowhere in
 * the app.
 */
describe('examsToLessons', () => {
  const subject = (
    status: 'registered' | 'available',
    term?: { date: string; time: string; room?: string; durationMinutes?: number }
  ): ExamSubject =>
    ({
      version: 1,
      id: 'MAT',
      name: 'Matematika',
      code: 'EBC-MT',
      sections: [
        {
          id: 'sec-1',
          name: 'zkouška',
          type: 'zkouška',
          status,
          ...(term ? { registeredTerm: { id: 't1', teacher: 'Novák', ...term } } : {}),
          terms: [],
        },
      ],
    }) as unknown as ExamSubject;

  it('turns a registered term into an exam block on its day and time', () => {
    const [lesson] = examsToLessons([
      subject('registered', { date: '13.12.2026', time: '09:00', room: 'Q01' }),
    ]);
    expect(lesson).toMatchObject({
      date: '20261213',
      startTime: '09:00',
      endTime: '10:30',
      courseCode: 'EBC-MT',
      courseName: 'Matematika - zkouška',
      room: 'Q01',
      isExam: true,
    });
  });

  it('ends at the length IS published for the term', () => {
    const [lesson] = examsToLessons([
      subject('registered', { date: '15.12.2026', time: '08:00', durationMinutes: 120 }),
    ]);
    expect(lesson?.endTime).toBe('10:00');
  });

  it('leaves out a section the student is not registered for', () => {
    expect(examsToLessons([subject('available')])).toEqual([]);
  });
});
