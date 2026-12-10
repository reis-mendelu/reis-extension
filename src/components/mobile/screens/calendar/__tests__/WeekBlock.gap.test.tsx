import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WeekBlock } from '../WeekBlock';
import type { BlockLesson } from '../../../../../types/calendarTypes';

/**
 * A study room booked 13:00–15:00 ends when the next lesson starts, and the
 * two blocks touched with no line between them (Dominik, 10. 12.: "se
 * studovna lepí na další hodinu"). Lessons have ten minutes between them;
 * a booking need not. Every block ends 4px short of its time, so two that
 * meet still read as two.
 */
const booking = {
  id: 'library:1',
  date: '20261207',
  startTime: '13:00',
  endTime: '15:00',
  courseCode: '',
  courseName: 'IC práva',
  room: '',
  teachers: [],
  isSeminar: 'false',
  isCustom: true,
  customEventId: 'library:1',
} as unknown as BlockLesson;

describe('WeekBlock: blocks that meet', () => {
  it('ends 4px short of its time', () => {
    render(
      <WeekBlock
        block={{ lesson: booking, top: 50, height: 15, lane: 0, lanes: 1 }}
        wide={false}
        gridPx={600}
        onOpen={vi.fn()}
      />
    );
    const el = screen.getByRole('button');
    expect(el.style.top).toBe('50%');
    expect(el.style.height).toBe('calc(15% - 4px)');
  });
});
