import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Society events in the calendar (RE-006) are on the PHONE tree only, the
 * iPad included: the Den strip above the agenda and the Týden emoji under the
 * day chips, opening a sheet over the calendar.
 *
 * The extension's calendar does not show them, deliberately, for now. The
 * brief (Elijah, 5 December 2026) named the phone's Den and Týden and their
 * mockups m5/m6 and nothing on desktop, and the extension sits beside IS on a
 * screen where the campus map and its Akce list are one click from the
 * calendar. Whether the desktop week gets the same row is Elijah's call; until
 * then this pins both halves, so neither appears or goes by accident.
 */
const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');

describe('calendar events placement', () => {
  it.each([
    'components/WeeklyCalendar/index.tsx',
    'components/WeeklyCalendar/WeeklyCalendarHeader.tsx',
    'components/WeeklyCalendar/WeeklyCalendarGrid.tsx',
    'components/WeeklyCalendar/WeeklyCalendarDay.tsx',
    'components/WeeklyCalendar/DailyView.tsx',
  ])('%s shows no society events', (file) => {
    expect(read(file)).not.toMatch(/useVisibleMapEvents|dayEvents|DayEventStrip|WeekEventEmojiRow/);
  });

  it.each([
    ['components/mobile/screens/CalendarScreen.tsx', 'DayEventStrip'],
    ['components/mobile/screens/calendar/WeekBody.tsx', 'WeekEventEmojiRow'],
  ])('%s still does', (file, name) => {
    expect(read(file)).toContain(name);
  });
});
