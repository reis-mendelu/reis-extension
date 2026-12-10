import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Society events in the calendar (RE-006) are on BOTH trees, by the same rule:
 * a tag under the day with the emoji and the title, or the count on a day
 * with more (Google Calendar's way, Dominik 10. 12.); a click or tap opens the
 * day's list and from it the card; nothing among the hours.
 *
 * - phone and iPad: the tags under the day chips, in Den and in Týden (Den's
 *   strip above the agenda said it twice and went, Dominik 10. 12.), opening
 *   a sheet over the calendar;
 * - extension: the tags under each day's name in the week header, opening a
 *   popover under it (Elijah, 8 December 2026).
 *
 * Both show the list and the card through one body, `DayEventsBody`, so the
 * two cannot drift apart. Since RE-009 the whole day's header is the control
 * on both, its tag one shared component (`DayEventChip`) laid out by one
 * shared rule (`weekEventChips`), with one shared
 * one-time bubble (`EventTapHint`), and a second one at a lesson
 * (`LessonTapHint`, variant A) that replaced the extension's old dot. This pins
 * every half, so none goes by accident.
 */
const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');

describe('calendar events placement', () => {
  it.each([
    ['components/mobile/screens/calendar/DayChips.tsx', 'useWeekDayEvents(days.map(toIso))'],
    ['components/mobile/screens/calendar/WeekBody.tsx', 'useWeekDayEvents'],
    ['components/WeeklyCalendar/WeeklyCalendarHeader.tsx', 'HeaderDayEvents'],
    ['components/mobile/sheets/DayEventsSheet.tsx', 'DayEventsBody'],
    ['components/WeeklyCalendar/HeaderDayEvents.tsx', 'DayEventsBody'],
    // The same tag, laid out by the same rule, and the same one-time bubble on both.
    ['components/mobile/screens/calendar/WeekDayEvents.tsx', 'DayEventChip'],
    ['components/WeeklyCalendar/HeaderDayEvents.tsx', 'DayEventChip'],
    ['components/mobile/screens/calendar/useWeekDayEvents.ts', 'weekEventChips'],
    ['components/WeeklyCalendar/WeeklyCalendarHeader.tsx', 'weekEventChips'],
    ['components/mobile/screens/calendar/WeekDayEvents.tsx', 'EventTapHint'],
    ['components/WeeklyCalendar/WeeklyCalendarHeader.tsx', 'EventTapHint'],
    // Variant A: the lesson bubble, and the blocks it points at, on both.
    ['components/mobile/screens/calendar/WeekGrid.tsx', 'LessonTapHint'],
    ['components/WeeklyCalendar/index.tsx', 'LessonTapHint'],
    ['components/mobile/screens/calendar/WeekBlock.tsx', 'data-lesson-block'],
    ['components/WeeklyCalendar/WeeklyCalendarDay.tsx', 'data-lesson-block'],
  ])('%s shows them (%s)', (file, name) => {
    expect(read(file)).toContain(name);
  });

  // A weekend day a visible event starts on gets its column on both trees, so
  // its emoji has somewhere to be (review of #846). Which days, never a block.
  it.each([
    'components/WeeklyCalendar/useCalendarData.ts',
    'components/mobile/screens/calendar/DayChips.tsx',
    'components/mobile/screens/calendar/WeekGrid.tsx',
    'components/mobile/screens/calendar/WeekBody.tsx',
  ])('%s shows a weekend day an event starts on', (file) => {
    expect(read(file)).toContain('useEventStartDays');
  });

  // Among the hours a block would sit on a lesson: the week's grid, its days
  // and the extension's day view stay without events.
  it.each([
    'components/WeeklyCalendar/index.tsx',
    'components/WeeklyCalendar/WeeklyCalendarGrid.tsx',
    'components/WeeklyCalendar/WeeklyCalendarDay.tsx',
    'components/WeeklyCalendar/DailyView.tsx',
  ])('%s shows none', (file) => {
    expect(read(file)).not.toMatch(/useVisibleMapEvents|dayEvents|DayEventsBody|HeaderDayEvents/);
  });
});
