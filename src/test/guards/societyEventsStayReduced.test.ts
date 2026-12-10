import { describe, it, expect } from 'vitest';
import { execSync } from 'node:child_process';

/**
 * Society events were reduced on purpose (spec 2026-10-08,
 * docs/superpowers/specs/2026-10-08-society-events-reduction-design.md): no RSVP,
 * no attendee counts, no reminders. Students are shown that an event exists,
 * quietly — on the map, in Novinky, and (RE-006) as a strip and emoji in the
 * phone calendar, never as a block among its hours. A returning RSVP call or a scheduled local notification means someone
 * rebuilt what was removed — read the spec before loosening this.
 *
 * The patterns match comments too: reword a doc comment that names a removed
 * call rather than weakening the guard.
 */
const grep = (pattern: string, alsoExclude: string[] = []) => {
  try {
    // The cleanup module names retired keys on purpose; it is the one exception.
    const excludes = ['src/test/guards', 'src/services/cleanup', ...alsoExclude]
      // Double quotes: execSync runs cmd.exe on Windows, where single quotes are literal.
      .map((p) => `":!${p}"`)
      .join(' ');
    return execSync(`git grep -n -E "${pattern}" -- src ${excludes}`, { encoding: 'utf8' });
  } catch (err) {
    // git grep exits 1 when nothing matches — the passing case. Anything else
    // (no git, a bad pattern) must fail loudly, not pass as "no matches".
    if ((err as { status?: number }).status === 1) return '';
    throw err;
  }
};

describe('society events stay reduced', () => {
  it('no RSVP call', () => {
    expect(grep('set_event_rsvp|get_event_rsvps')).toBe('');
  });

  // Two schedulers. Exam-opening reminders (spec 2026-10-20), and Novinky's rows
  // as notifications, 1:1 (decided with Dominik 2026-11-17): a society event is
  // announced when it appears in Novinky, behind the "Od spolků a MENDELU"
  // switch. That is an announcement, never a reminder before the event: event
  // reminders stay gone, which the second test pins.
  it('no scheduled local notifications besides exam openings and Novinky rows', () => {
    expect(
      grep('LocalNotifications\\.schedule', [
        'src/mobile/examReminders.ts',
        'src/mobile/novinkyPost.ts',
        // The scheduled reminders (2026-11-17): exams and boxes, never society events.
        'src/mobile/deadlineReminders.ts',
      ])
    ).toBe('');
  });

  it('Novinky rows are posted now, never scheduled for later', () => {
    expect(
      execSync('git grep -n -E "schedule: \\{|\\bat:" -- src/mobile/novinkyPost.ts || true', {
        encoding: 'utf8',
      })
    ).toBe('');
  });

  // The one exception to "no timetable block" (RE-006, amended 2026-12-06): Den's
  // strip above the agenda and Týden's emoji under the day chips, and since
  // 2026-12-08 the extension's emoji under each day in its week header, nothing else.
  // RE-009 (2026-12-08) made the whole day the control that opens those events
  // (useWeekDayEvents, replacing WeekEventEmojiRow); what it shows is still the
  // emoji and a count, and no event is drawn among the hours.
  // Any other calendar file reading the events is a block among the hours on its
  // way back, and so is a society event turned into a lesson or a custom event.
  it('the calendar shows events only in the Den strip and the week emoji rows', () => {
    const readers = grep('useVisibleMapEvents|mapEvents|dayEvents', [
      'src/components/mobile/screens/calendar/__tests__',
      'src/components/WeeklyCalendar/__tests__',
    ])
      .split('\n')
      .filter((l) =>
        /^src\/components\/(mobile\/screens\/(calendar\/|CalendarScreen)|WeeklyCalendar\/)/.test(l)
      )
      .map((l) => l.split(':')[0])
      .filter((f, i, all) => all.indexOf(f) === i)
      .sort();
    expect(readers).toEqual([
      'src/components/WeeklyCalendar/HeaderDayEvents.tsx',
      'src/components/WeeklyCalendar/WeeklyCalendarHeader.tsx',
      'src/components/mobile/screens/calendar/DayEventStrip.tsx',
      'src/components/mobile/screens/calendar/useWeekDayEvents.ts',
    ]);
  });

  it('a society event never becomes a lesson or a custom event in the calendar', () => {
    const files = [
      'src/utils/dayEvents.ts',
      'src/components/mobile/screens/calendar/DayEventStrip.tsx',
      'src/components/mobile/screens/calendar/useWeekDayEvents.ts',
      'src/components/mobile/sheets/DayEventsSheet.tsx',
      'src/components/CampusMap/DayEventsBody.tsx',
      'src/components/WeeklyCalendar/HeaderDayEvents.tsx',
      'src/hooks/useEventStartDays.ts',
    ].join(' ');
    expect(
      execSync(
        `git grep -n -E "BlockLesson|customEvent|CustomEvent|addCalendar" -- ${files} || true`,
        { encoding: 'utf8' }
      )
    ).toBe('');
  });

  // The old follow (5.1.1–5.3.0) is gone. Its successor (RE-010, and adding a
  // society: Dominik 2026-12-09) is a per-society choice, Vše / Jen kalendář /
  // Skryto, reached only through an event card's quiet ⋯ and Nastavení
  // (utils/societyPrefs). It changes what the calendar and Novinky show, never
  // the map, and it is kept on the device: no reminder, no count, nothing sent.
  it('no follow store', () => {
    expect(
      grep('reis_subscribed_associations|toggleFollow|useSpolkySettings|createFollowSlice')
    ).toBe('');
  });

  it('the per-society choice never reaches the map or Supabase', () => {
    expect(
      grep('societyPrefs|societyPrefFor|inMyCalendar', [
        'src/utils/societyPrefs.ts',
        'src/store',
        'src/hooks/useVisibleMapEvents.ts',
        'src/hooks/useNotificationFeed.ts',
        'src/hooks/useSettingsSocieties.ts',
        'src/utils/novinky/buildFeed.ts',
        'src/components/CampusMap/SocietyEventMenu.tsx',
        'src/components/mobile/screens/profile/SocietyCalendarRows.tsx',
        'src/components/Sidebar/Profile/SocietyCalendarSection.tsx',
        // Tests set the choice up; the locales name its strings.
        '*__tests__*',
        'src/i18n',
      ])
    ).toBe('');
  });
});
