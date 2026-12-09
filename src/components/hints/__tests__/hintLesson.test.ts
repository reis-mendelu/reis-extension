import { describe, it, expect } from 'vitest';
import { hintLessons, lessonHintKey } from '../hintLesson';
import type { BlockLesson } from '../../../types/calendarTypes';

const lesson = (startTime: string, endTime = '12:00', more: Partial<BlockLesson> = {}) =>
  ({ id: startTime, date: '20260914', startTime, endTime, ...more }) as BlockLesson;

const empty = (): BlockLesson[][] => [[], [], [], [], [], [], []];
const at = (h: number, m = 0) => new Date(2026, 8, 14, h, m);

describe('hintLessons', () => {
  it('finds a lesson in a later column', () => {
    const days = empty();
    days[2] = [lesson('10:00')];
    expect(hintLessons(days, -1, 5, at(8))[0]?.id).toBe('10:00');
  });

  it('can target a Saturday lesson when Saturday is a drawn column', () => {
    const days = empty();
    days[5] = [lesson('09:00')];
    expect(hintLessons(days, -1, 6, at(8))[0]?.id).toBe('09:00');
  });

  it('ignores a Saturday lesson while Saturday is not drawn', () => {
    const days = empty();
    days[5] = [lesson('09:00')];
    expect(hintLessons(days, -1, 5, at(8))).toEqual([]);
  });

  it('prefers a lesson happening right now today', () => {
    const days = empty();
    days[1] = [lesson('14:00', '15:00'), lesson('09:00', '11:00')];
    expect(hintLessons(days, 1, 5, at(10))[0]?.id).toBe('09:00');
  });

  it('then the next one later today', () => {
    const days = empty();
    days[1] = [lesson('16:00', '17:00'), lesson('14:00', '15:00'), lesson('08:00', '09:00')];
    expect(hintLessons(days, 1, 5, at(10))[0]?.id).toBe('14:00');
  });

  it('falls forward to the next day that has anything, wrapping within the drawn week', () => {
    const days = empty();
    days[0] = [lesson('08:00')];
    // Today is Friday (4) with nothing left; the search wraps to Monday.
    expect(hintLessons(days, 4, 5, at(20))[0]?.id).toBe('08:00');
  });

  it('never an own event or a library booking: neither opens a subject', () => {
    const days = empty();
    days[0] = [
      lesson('07:00', '08:00', { isCustom: true }),
      lesson('07:30', '08:00', { customEventId: 'library:1' }),
      lesson('10:00'),
    ];
    expect(hintLessons(days, -1, 5, at(6))[0]?.id).toBe('10:00');
  });

  it('returns null when the week holds nothing', () => {
    expect(hintLessons(empty(), 2, 5, at(9))).toEqual([]);
  });

  it('keys a lesson by its day as well as its id', () => {
    expect(lessonHintKey(lesson('10:00'))).toBe('20260914:10:00');
  });

  it('lists every lesson of the week, the preferred first and past ones last', () => {
    const days = empty();
    days[0] = [lesson('08:00', '09:00'), lesson('14:00', '15:00')];
    days[1] = [lesson('10:00', '11:00', { id: 'tue' })];
    expect(hintLessons(days, 0, 5, at(10)).map((l) => l.id)).toEqual(['14:00', 'tue', '08:00']);
  });
});
