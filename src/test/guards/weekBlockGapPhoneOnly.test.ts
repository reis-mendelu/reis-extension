import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Two week blocks that meet (a study room booked until 15:00, a lesson at
 * 15:00) touched with no line between them, so every phone block ends 4px
 * short (Dominik, 10. 12.).
 *
 * Phone and iPad only, on purpose: study room bookings are a phone feature,
 * and the extension's calendar has no blocks a student adds
 * (WeeklyCalendarDay's CUSTOM_EVENTS_ENABLED is false), so its lessons keep
 * IS's ten minutes between them. Both halves are pinned.
 */
const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');

describe('week blocks that meet', () => {
  it('a phone block ends short of its time', () => {
    const block = read('components/mobile/screens/calendar/WeekBlock.tsx');
    expect(block).toContain('const END_GAP_PX = 4;');
    expect(block).toContain('height: `calc(${block.height}% - ${END_GAP_PX}px)`');
  });

  it('the extension has no blocks a student adds', () => {
    expect(read('components/WeeklyCalendar/WeeklyCalendarDay.tsx')).toContain(
      'const CUSTOM_EVENTS_ENABLED = false;'
    );
  });
});
