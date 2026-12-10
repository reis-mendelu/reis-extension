import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FEATURE_SIGNALS } from '../../api/featureUsage';

/**
 * The decision counters (spec 2026-12-10) pinned to where they fire, per tree.
 * A label counted on one tree only would make its share of daily installs a
 * phone number without saying so, the way screenSignalsHaveBothTrees.test.ts
 * guards the screens (screen_registration is pinned there).
 *
 * Shared files appear in both lists: CampusMap's event layer, list and stepper
 * are mounted by both maps, useOpenNotification by the phone's Novinky sheet
 * and the extension's bell, and the map slice by both.
 *
 * One tree only, each with its reason, so nobody "fixes" it later:
 * - `map_from_person`: the extension has no person-to-map path (its
 *   PersonHoverCard and people search have no map control).
 * - `notifications_granted` and `notification_tapped_*`: the extension has no
 *   system notifications; it is bell-only, since Chrome's `notifications`
 *   permission would switch reIS off at the update that asks for it
 *   (desktopHasNoExamSystemNotifications.test.ts).
 * - `registration_*`: registration is phone/iPad only for now
 *   (desktopHasNoRegistration.test.ts). They fire from shared code (the sender,
 *   the slice), which only the phone's Registrace arms today; when the
 *   extension gets registration, they come with it.
 */
const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');

type Sites = { phone: string[]; extension: string[] };
const EVENT_MAP = [
  'components/CampusMap/EventLayer.tsx',
  'components/CampusMap/MapEventsSection.tsx',
  'components/CampusMap/useEventSteps.ts',
  'hooks/useOpenNotification.ts',
];

/** Each file must call `trackFeatureSignal('<label>'`. */
const CALLS: Record<string, Sites> = {
  map_from_lesson: {
    phone: ['components/mobile/screens/calendar/useShowLessonOnMap.ts'],
    extension: ['components/SubjectFileDrawer/Header/CourseMeta.tsx'],
  },
  map_from_tab: {
    phone: ['components/mobile/nav/BottomNav.tsx'],
    extension: ['components/Sidebar.tsx'],
  },
  map_from_person: { phone: ['components/mobile/sheets/PersonSheet.tsx'], extension: [] },
  map_from_event: {
    phone: [
      'hooks/useOpenNotification.ts',
      'mobile/novinkyTaps.ts',
      'components/mobile/sheets/DayEventsSheet.tsx',
    ],
    extension: ['hooks/useOpenNotification.ts', 'components/WeeklyCalendar/HeaderDayEvents.tsx'],
  },
  map_room_searched: {
    phone: ['components/mobile/screens/MapScreen.tsx'],
    extension: ['components/CampusMap/RoomSearch.tsx'],
  },
  // Also at every map_from_event site (spec update f30c0085), never in focusEventById.
  map_event_opened: {
    phone: [...EVENT_MAP, 'mobile/novinkyTaps.ts', 'components/mobile/sheets/DayEventsSheet.tsx'],
    extension: [...EVENT_MAP, 'components/WeeklyCalendar/HeaderDayEvents.tsx'],
  },
  map_room_not_on_plan: {
    phone: ['store/slices/createMapSlice.ts'],
    extension: ['store/slices/createMapSlice.ts'],
  },
  notifications_granted: { phone: ['mobile/notificationPermission.ts'], extension: [] },
  registration_send_late: { phone: ['store/slices/createRegistrationSlice.ts'], extension: [] },
};

/**
 * Labels a helper returns and one caller sends: the helper names the label,
 * the caller hands whatever it returns to `trackFeatureSignal`.
 */
const VIA: Record<string, { helper: string; caller: string }> = {
  notification_tapped_exam: {
    helper: 'mobile/notificationTapSignal.ts',
    caller: 'mobile/notificationTaps.ts',
  },
  notification_tapped_novinky: {
    helper: 'mobile/notificationTapSignal.ts',
    caller: 'mobile/notificationTaps.ts',
  },
  notification_tapped_deadline: {
    helper: 'mobile/notificationTapSignal.ts',
    caller: 'mobile/notificationTaps.ts',
  },
  registration_added: {
    helper: 'services/registration/sendSignals.ts',
    caller: 'store/slices/createRegistrationSlice.ts',
  },
  registration_refused: {
    helper: 'services/registration/sendSignals.ts',
    caller: 'store/slices/createRegistrationSlice.ts',
  },
  registration_unsent: {
    helper: 'services/registration/sendSignals.ts',
    caller: 'store/slices/createRegistrationSlice.ts',
  },
};

/** One-tree labels and the guard that records why. */
const PHONE_ONLY: Record<string, string> = {
  map_from_person: 'src/test/guards/decisionCountersByTree.test.ts',
  notifications_granted: 'src/test/guards/desktopHasNoExamSystemNotifications.test.ts',
  notification_tapped_exam: 'src/test/guards/desktopHasNoExamSystemNotifications.test.ts',
  notification_tapped_novinky: 'src/test/guards/desktopHasNoExamSystemNotifications.test.ts',
  notification_tapped_deadline: 'src/test/guards/desktopHasNoDeadlineReminders.test.ts',
  registration_added: 'src/test/guards/desktopHasNoRegistration.test.ts',
  registration_refused: 'src/test/guards/desktopHasNoRegistration.test.ts',
  registration_unsent: 'src/test/guards/desktopHasNoRegistration.test.ts',
  registration_send_late: 'src/test/guards/desktopHasNoRegistration.test.ts',
};

const DECISION_LABELS = FEATURE_SIGNALS.slice(
  FEATURE_SIGNALS.indexOf('map_from_lesson'),
  FEATURE_SIGNALS.indexOf('registration_send_late') + 1
).filter((s) => !s.startsWith('screen_'));

describe('decision counters by tree', () => {
  it('pins every decision label, once', () => {
    expect(DECISION_LABELS).toHaveLength(15);
    expect([...Object.keys(CALLS), ...Object.keys(VIA)].sort()).toEqual(
      [...DECISION_LABELS].sort()
    );
  });

  it('a one-tree label has a recorded reason, and only those are one-tree', () => {
    const oneTree = [
      ...Object.entries(CALLS)
        .filter(([, t]) => t.extension.length === 0)
        .map(([k]) => k),
      ...Object.keys(VIA),
    ].sort();
    expect(oneTree).toEqual(Object.keys(PHONE_ONLY).sort());
    for (const guard of Object.values(PHONE_ONLY))
      expect(readFileSync(resolve(process.cwd(), guard), 'utf8').length).toBeGreaterThan(0);
  });

  for (const [label, trees] of Object.entries(CALLS)) {
    for (const [tree, files] of Object.entries(trees)) {
      it.each(files)(`${label} fires on the ${tree} tree in %s`, (file) => {
        expect(read(file)).toMatch(new RegExp(`trackFeatureSignal\\(\\s*'${label}'`));
      });
    }
  }

  it.each(Object.entries(VIA))('%s is named by its helper and sent by its caller', (label, v) => {
    expect(read(v.helper)).toContain(`'${label}'`);
    expect(read(v.caller)).toContain('trackFeatureSignal(');
  });

  // Entry labels go at the entry, never in focusRoomByCode, which the map's
  // own search calls too: a room search must not count as a lesson.
  it('the map slice counts only the lesson miss, and only for a lesson', () => {
    const slice = read('store/slices/createMapSlice.ts');
    expect(slice).not.toMatch(/trackFeatureSignal\(\s*'map_from_/);
    // focusEventById is also the admin console list's: never counted there.
    expect(slice).not.toContain("'map_event_opened'");
    expect(slice).toContain("opts?.from === 'lesson'");
  });

  it.each(['components/CampusMap/RoomSearch.tsx', 'components/mobile/screens/MapScreen.tsx'])(
    '%s never names a lesson origin',
    (file) => {
      expect(read(file)).not.toContain("from: 'lesson'");
    }
  );
});
