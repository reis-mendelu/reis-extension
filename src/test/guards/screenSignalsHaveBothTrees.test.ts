import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FEATURE_SIGNALS } from '../../api/featureUsage';

/**
 * Every `screen_*` counter fires on BOTH trees (2026-11-07). A screen counted
 * on the phone only would make the admin console's "share of daily installs"
 * silently a phone number, and nothing on the panel would say so.
 *
 * Each label is pinned to the file that shows the surface in each tree. A
 * counter fires when the surface is SHOWN — a mount, or the open state of a
 * surface that stays mounted — never per tap.
 *
 * Deliberate omissions, so they are not "fixed" later:
 * - The map has no `screen_map`: `map_dwell_3s` (`hooks/useMapDwell`, mounted
 *   by both map surfaces) already answers "opened the map", with a three-second
 *   floor that drops a tab passed through, and history back to September.
 * - The phone's Den menu card (`MenuCard`) is not `screen_menu`: it sits under
 *   every day, so it would count the calendar a second time. Only an opened
 *   menu counts — the sheet on the phone, the chef-hat popover in the extension.
 * - ISIC and Knihovna are phone-only BY DECISION (`desktopHasNoIskam.test.ts`,
 *   `desktopHasNoLibraryBooking.test.ts` say why), so their `extension` list is
 *   empty on purpose and the admin share is a phone share. Pinned below.
 * - Vývěska (`screen_bulletin`) was removed on 10 Dec 2026. The label stays in
 *   the client list because the database whitelist must equal it and older
 *   builds still send it; nothing in this build does (RETIRED below).
 */
const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');

const SCREENS: Record<string, { phone: string[]; extension: string[] }> = {
  screen_calendar: {
    phone: ['components/mobile/screens/CalendarScreen.tsx'],
    extension: ['components/WeeklyCalendar/index.tsx'],
  },
  screen_subjects: {
    phone: ['components/mobile/screens/SubjectsScreen.tsx'],
    extension: ['components/SubjectsPanel/index.tsx'],
  },
  screen_menu: {
    phone: ['components/mobile/sheets/MenuSheet.tsx'],
    // The popover's content, split out of WeeklyCalendarHeader for the S-klub tab.
    extension: ['components/WeeklyCalendar/MenuPopoverContent.tsx'],
  },
  screen_search: {
    phone: ['components/mobile/sheets/SearchSheet.tsx'],
    // Three ways in: the narrow header's overlay, the sidebar's Lidé popover,
    // and the subject search on Studijní plán.
    extension: [
      'components/SearchBar/MobileSearchOverlay.tsx',
      'components/SearchBar/PeopleSearchPopover.tsx',
      'components/SearchBar/index.tsx',
    ],
  },
  screen_notifications: {
    phone: ['components/mobile/sheets/NotificationsSheet.tsx'],
    extension: ['components/Notifications/NotificationDropdown.tsx'],
  },
  // Stáže: the denominator for the click count handed to partners. Only a
  // student a partner is shown to ever sees it, so it is a share of THEM.
  screen_internships: {
    phone: ['components/mobile/sheets/InternshipsSheet.tsx'],
    extension: ['components/Internships/InternshipsMenu.tsx'],
  },
  screen_exams: {
    phone: ['components/mobile/screens/ExamsScreen.tsx'],
    extension: ['components/ExamPanel/index.tsx'],
  },
  // One page, hosted by both trees (the phone's StudyPlanSheet wraps it).
  screen_study_plan: {
    phone: ['components/SubjectsPanel/StudyPlanPage.tsx'],
    extension: ['components/SubjectsPanel/StudyPlanPage.tsx'],
  },
  // Doklady: the phone's sheet, the extension's drawer from the Student flyout.
  screen_documents: {
    phone: ['components/mobile/sheets/DocsSheet.tsx'],
    extension: ['components/StudyDocuments/DocumentsDrawer.tsx'],
  },
  // ISIC and Knihovna: phone/iPad only, by decision (see the header).
  screen_isic: {
    phone: ['components/mobile/sheets/IskamSheet.tsx'],
    extension: [],
  },
  // The study-rooms card on the phone map, shown when a library is selected.
  screen_library: {
    phone: ['components/mobile/screens/map/library/LibraryCard.tsx'],
    extension: [],
  },
  // Podpořit reIS: phone/iPad only (Dominik 2026-12-01: cut the extension).
  screen_support: {
    phone: ['components/mobile/sheets/SupportSheet.tsx'],
    extension: [],
  },
  // Registrace: phone/iPad only, like registration itself (spec 2026-12-10).
  screen_registration: {
    phone: ['components/mobile/registration/RegistrationSheet.tsx'],
    extension: [],
  },
};

const PHONE_ONLY: Record<string, string> = {
  screen_isic: 'src/test/guards/desktopHasNoIskam.test.ts',
  screen_library: 'src/test/guards/desktopHasNoLibraryBooking.test.ts',
  screen_support: 'src/test/guards/supportIsPhoneOnly.test.ts',
  screen_registration: 'src/test/guards/desktopHasNoRegistration.test.ts',
};

/**
 * Screens outside both UI trees, so this guard does not hold them. `screen_popup`
 * is the extension's toolbar popup (spec 2026-12-01, "Counting"): its own
 * entrypoint, beside the iframe app rather than in it, and a phone has no
 * toolbar. Its call and its own pin come with the popup (that spec's PR 4).
 */
const OUTSIDE_TREES = ['screen_popup'];

/** Labels of removed screens: still accepted from older builds, sent by none here. */
const RETIRED = ['screen_bulletin'];

describe('screen counters fire on both trees', () => {
  it('an empty extension list is only for a phone-only surface with a recorded decision', () => {
    const empty = Object.entries(SCREENS)
      .filter(([, t]) => t.extension.length === 0)
      .map(([k]) => k)
      .sort();
    expect(empty).toEqual(Object.keys(PHONE_ONLY).sort());
    for (const guard of Object.values(PHONE_ONLY)) {
      expect(readFileSync(resolve(process.cwd(), guard), 'utf8').length).toBeGreaterThan(0);
    }
  });

  it('every screen_* label the client sends is pinned here', () => {
    const sent = FEATURE_SIGNALS.filter(
      (s) => s.startsWith('screen_') && !OUTSIDE_TREES.includes(s) && !RETIRED.includes(s)
    ).sort();
    expect(Object.keys(SCREENS).sort()).toEqual(sent);
  });

  for (const [signal, trees] of Object.entries(SCREENS)) {
    for (const [tree, files] of Object.entries(trees)) {
      it.each(files)(`${signal} fires on the ${tree} tree in %s`, (file) => {
        expect(read(file)).toMatch(new RegExp(`useScreenSignal\\(\\s*'${signal}'`));
      });
    }
  }

  // These stay mounted while closed, so without their open flag the
  // extension's search would read close to 100 %.
  it.each([
    ['components/SearchBar/MobileSearchOverlay.tsx', "useScreenSignal('screen_search', isOpen)"],
    ['components/SearchBar/index.tsx', "useScreenSignal('screen_search', isOpen)"],
    ['components/Internships/InternshipsMenu.tsx', "useScreenSignal('screen_internships', shown)"],
    // The drawer stays mounted while closed.
    [
      'components/StudyDocuments/DocumentsDrawer.tsx',
      "useScreenSignal('screen_documents', isOpen)",
    ],
    // Not the boot default: only once useAppLogic has restored the saved view.
    ['components/WeeklyCalendar/index.tsx', "useScreenSignal('screen_calendar', countVisit)"],
    ['components/AppMain.tsx', 'countVisit={viewRestored}'],
  ])('%s counts only while open', (file, call) => {
    expect(read(file)).toContain(call);
  });

  // Study plan is one shared page, so the loop above only proves the hook is in
  // it. Each tree must still render that page.
  it.each([
    ['components/mobile/sheets/StudyPlanSheet.tsx', '<StudyPlanPage'],
    ['components/AppMain.tsx', '<StudyPlanPage'],
  ])('%s renders StudyPlanPage', (file, tag) => {
    expect(read(file)).toContain(tag);
  });

  it('a retired label is sent from nowhere in this build', () => {
    for (const label of RETIRED) {
      const hits = execSync(`grep -rln "useScreenSignal('${label}'" src || true`, {
        encoding: 'utf8',
      }).trim();
      expect(hits, label).toBe('');
    }
  });

  it('the map keeps map_dwell_3s on both trees instead', () => {
    expect(FEATURE_SIGNALS).not.toContain('screen_map');
    expect(read('components/mobile/screens/MapScreen.tsx')).toContain('useMapDwell()');
    expect(read('components/CampusMap/CampusMapView.tsx')).toContain('useMapDwell()');
  });

  it('the Den menu card stays uncounted', () => {
    expect(read('components/mobile/screens/calendar/MenuCard.tsx')).not.toContain(
      'useScreenSignal'
    );
  });
});
