import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Den and Týden were aligned on the PHONE tree only (Dominik, 10. 12.), and on
 * purpose: each change makes the phone's two views agree with each other, or
 * with what the extension already did.
 *
 * - "Teď" on Den's card and the countdown on Týden's strip
 *   (`NowNextCard.tsx`, `WeekNowStrip.tsx`): the extension has no now card at
 *   all; its week shows the running lesson by the red now-line alone.
 * - The chef hat in Den's header too (`WeekMenuButton.tsx`): the extension
 *   already has a hat on every day's header cell.
 * - Den's event strip keeping its start time (`DayEventStrip.tsx`): the
 *   extension has no Den strip; its day view stays without events
 *   (calendarEventsOnBothTrees), and its week shows them as the same tags the
 *   phone's Týden does (`DayEventChip`).
 * - The empty week's line: the phone took the extension's own strings.
 * - Den's row of days carries Týden's event tags (`DayChips.tsx`, `DayChip.tsx`)
 *   and no second menu card under the day (`DayBody.tsx`, the hat is the one
 *   way in): the extension has no Den, so there is nothing there to change.
 *
 * Both halves are pinned, so neither half goes by accident.
 */
const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');

describe('Den and Týden aligned on the phone', () => {
  it.each([
    ['components/mobile/screens/calendar/NowNextCard.tsx', 'mobile.calendar.nowLabel'],
    ['components/mobile/screens/calendar/WeekNowStrip.tsx', 'mobile.calendar.endsIn'],
    ['components/mobile/screens/calendar/DayEventStrip.tsx', 'map.fromTime'],
    ['components/mobile/screens/calendar/WeekBody.tsx', 'calendar.emptyWeek'],
  ])('%s says it (%s)', (file, key) => {
    expect(read(file)).toContain(key);
  });

  it('the hat is no longer Týden-only', () => {
    expect(read('components/mobile/screens/calendar/WeekMenuButton.tsx')).not.toMatch(
      /view !== 'week'\) return null/
    );
  });

  it("Den's row shows the week's tags and Den has no menu card", () => {
    expect(read('components/mobile/screens/calendar/DayChips.tsx')).toContain(
      'useWeekDayEvents(days.map(toIso))'
    );
    expect(read('components/mobile/screens/calendar/DayChip.tsx')).toContain(
      '{tight && showDot && below}'
    );
    expect(read('components/mobile/screens/calendar/DayBody.tsx')).not.toContain('MenuCard');
  });

  it('the extension already had the hat per day and the empty-week line', () => {
    expect(read('components/WeeklyCalendar/WeeklyCalendarHeader.tsx')).toContain('ChefHat');
    expect(read('components/WeeklyCalendar/index.tsx')).toContain('calendar.emptyWeek');
  });

  it('the extension has no now card to label', () => {
    expect(read('components/WeeklyCalendar/index.tsx')).not.toMatch(/NowNextCard|WeekNowStrip/);
  });
});
