import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * A tap on an event tag in Den opens the event and moves to its day at once
 * (Dominik, 10. 12.: tapping Svařák from Monday first only switched the day).
 *
 * Phone and iPad only, on purpose: the extension has no Den. Its week header
 * already opens a day's events on the first click (HeaderDayEvents), so the
 * same capability is there without this code. Both halves are pinned.
 */
const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');

describe('a Den tag opens its event in one tap', () => {
  it('the phone opens the event from a tag on any day', () => {
    const chips = read('components/mobile/screens/calendar/DayChips.tsx');
    expect(chips).toContain(`closest?.('[data-testid="day-event-chip"]')`);
    expect(chips).toContain('if (open && (onTag || iso === selectedIso)) open();');
    // The chip passes the click on, so DayChips can tell a tap on the tag.
    expect(read('components/mobile/screens/calendar/DayChip.tsx')).toContain(
      'onClick?: (e: MouseEvent<HTMLButtonElement>) => void;'
    );
  });

  it('the extension opens a day’s events on the first click', () => {
    expect(read('components/WeeklyCalendar/HeaderDayEvents.tsx')).toContain(
      'onClick={() => (isOpen ? close() : show())}'
    );
  });
});
