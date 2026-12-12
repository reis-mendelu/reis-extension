import { supabase } from '../services/spolky/supabaseClient';
import { isDemoMode } from '../errors/demoMode';
import { getInstallId } from '../services/identity/installId';
import { isHarnessEnabled } from '../utils/harnessEnabled';
import { logError } from '../utils/reportError';
import { hasDataConsent } from '../utils/firefoxDataConsent';
import { claimFirstOpen, confirmOpen, releaseOpen } from '../services/spolky/countedOpens';
import { currentSchool } from '../utils/school';
import type { School } from '../utils/school';

/**
 * The counters reIS keeps about its own features, and the per-event map view
 * counter beside them.
 *
 * Both writes here identify the DEVICE or the EVENT, never the student. The
 * feature signals carry the random per-install UUID
 * (`services/identity/installId.ts`) and a fixed label; the map view carries an
 * event id and no identifier at all. They therefore count INSTALLS, not people
 * — one student on a phone and a laptop is two, and a reinstall is a third.
 * Any dashboard built on them must say so, exactly as the admin usage panel
 * already does. Disclosed in PRIVACY.md section 2 and
 * docs/privacy-policy-app.md before either write existed.
 *
 * What is deliberately NOT recorded: which event a given install looked at.
 * Pairing the install id with an event id would be a behavioural profile, so
 * the two counters are kept in separate shapes that cannot be joined.
 */
export const FEATURE_SIGNALS = [
  /** Spent at least three seconds on the campus map. */
  'map_dwell_3s',
  /** The app configured the eduroam network itself (iOS/Android). */
  'eduroam_wifi_configured',
  /** A profile was handed over, which the student must still install (mac/windows). */
  'eduroam_profile_delivered',
  /** Týden was on screen on the phone or iPad (spec 2026-10-30). */
  'calendar_week_view',
  /*
   * One per screen, fired when it is SHOWN, on both trees (2026-11-07), so the
   * admin console can say "10 % of the day's installs opened Vývěska". Pinned
   * to their call sites by src/test/guards/screenSignalsHaveBothTrees.test.ts,
   * which also says why the map has none (`map_dwell_3s` answers it).
   */
  /** The calendar (phone tab, extension view). The default on the phone, so near 100 % there. */
  'screen_calendar',
  /** Předměty. */
  'screen_subjects',
  /** Jídelníček opened: the phone's sheet, the extension's chef-hat popover. */
  'screen_menu',
  /** A search surface opened. */
  'screen_search',
  /** Vývěska, removed 10 Dec 2026. Kept: the database whitelist must equal
   *  this list, older builds still send it and the console shows its history. */
  'screen_bulletin',
  /** Novinky: the feed behind the bell. */
  'screen_notifications',
  /** Zkoušky: the phone's tab, the extension's `exams` view. */
  'screen_exams',
  /** Studijní plán: one page, hosted by both trees. */
  'screen_study_plan',
  /** Doklady: the phone's sheet, the extension's drawer. */
  'screen_documents',
  /** ISIC balance sheet. Phone/iPad only, by decision (desktopHasNoIskam.test.ts). */
  'screen_isic',
  /** The library study-rooms card on the phone map. Phone/iPad only (desktopHasNoLibraryBooking.test.ts). */
  'screen_library',
  /** A study room was booked from the library card (phone/iPad only): the other half of `screen_library`'s open-to-booked funnel. */
  'library_booking_made',
  /** Stáže opened: the denominator for the click count below. Seen only by students a partner is shown to. */
  'screen_internships',
  /**
   * A click on a partner programme's card in Stáže, one label per programme
   * because the count is handed to that partner (2026-11-17: EY's "Cesta s EY").
   * A partner's label is added with its programme, never shared: a migration
   * widens the whitelist, so each is a deliberate step.
   */
  'internship_click_ey',
  /** The Brno job under EY's programme (2026-11-30), counted apart from the programme's site. */
  'internship_click_ey_brno',
  /** "Nová verze reISu" tapped in Novinky (phone/iPad): how many outdated installs went to update. */
  'app_update_opened',
  /**
   * The "Studijní opory" link under Předměty (both trees) tapped. One label per
   * partner, since the count is handed to that partner: mendelu.app's, shown by
   * programme from the admin console (2026-11-18).
   */
  'study_aids_click_mendelu_app',
  /**
   * A programme's Discord server under Předměty (both trees) tapped, one label
   * per server (2026-11-27): how many installs joined from reIS.
   */
  'study_aids_click_discord_b_oi',
  'study_aids_click_discord_b_aii',
  /** The "reIS v Claude" row in the extension's Novinky opened its guide: how many installs went to set it up. */
  'reis_for_claude_guide_opened',
  /** The critical-version pop-up appeared (phone/iPad; at most twice per install, utils/criticalUpdate). */
  'critical_update_shown',
  /** Its Update button, or the one on an empty screen, tapped: did the explanation get students to update? */
  'critical_update_opened',
  /**
   * The "Data pro projekt" line on an open odevzdávárna card tapped (both trees;
   * shown to Otevřená informatika and Aplikovaná informatika students on EBC-VWA
   * and EBC-PJ, 2026-11-28): how many installs went for the datasets.
   */
  'project_data_opened',
  /**
   * reIS asked the OS for its store-rating dialog (phone/iPad only; at most once
   * per 120 days per install), one label per moment so we can tell which one
   * brings the ask (2026-11-30). It counts the ASK, not a dialog shown or a
   * rating given: neither OS says. Added because the ratings stayed at four.
   */
  'store_review_asked_exam',
  'store_review_asked_file',
  'store_review_asked_open',
  /*
   * reIS at every UIS school (spec 2026-12-01, "Counting"). Whitelisted with the
   * migration that opens the count to the twelve schools; the calls come with
   * the popup and send-page. Every one carries the school label, like the rest.
   */
  /** The extension's toolbar popup was opened. */
  'screen_popup',
  /** "Otevřít reIS v IS" tapped in the popup. */
  'popup_open_is',
  /** A school's IS host was granted from the popup's school picker, switching reIS on there. */
  'school_enabled',
  /** A student sent the IS page behind a screen reIS could not read. */
  'page_sent',
  /** A student sent every page reIS reads for their school. */
  'school_pages_sent',
  /**
   * Podpořit reIS's sheet opened (phone/iPad only, supportIsPhoneOnly.test.ts).
   * An open, never a purchase: nothing about paying leaves the device, and
   * purchase counts come from App Store Connect and Play Console.
   */
  'screen_support',
  /*
   * Podniky na mapě (2026-12-04): what students open at S-klub Pixie and at
   * Design Lab MENDELU. One label per venue and per thing counted, never a
   * shared one, because each count is handed to that venue (data/venueSignals.ts
   * says which label belongs to which venue). Both trees: the card is one
   * shared component, VenueCard.
   */
  /** S-klub's card opened on the map (phone sheet, iPad rail, extension panel). */
  'venue_sklub_card',
  /** A menu category on S-klub's card tapped. */
  'venue_sklub_menu',
  /** Directions or Instagram on S-klub's card tapped. */
  'venue_sklub_link',
  /** S-klub's tab in the Jídelníček shown (the lunch offer and the day's dishes). */
  'venue_sklub_lunch',
  /** Design Lab's card opened on the map. */
  'venue_designlab_card',
  /** A category on Design Lab's card tapped (the espresso bar, rental and exhibitions). */
  'venue_designlab_menu',
  /** Directions or Instagram on Design Lab's card tapped. */
  'venue_designlab_link',
  /**
   * reIS sent the student's picked subjects to IS registration (called once per
   * send, not per subject; spec 2026-12-09, decision 16). Latched once per app
   * session like every label, so a second send in one session is not counted
   * again. The counter carries nothing about which subjects or what IS answered;
   * the subjects themselves go only to IS.
   */
  'registration_send',
  /**
   * reIS sent a žádost o výjimku (exception request) to IS for a registered
   * subject over its limit. Nothing about which subject, what the student wrote
   * or what the garant answers; the žádost itself goes only to IS.
   */
  'registration_exemption_send',
  /*
   * Three open decisions read from data (spec 2026-12-10, decision counters).
   * Like every label: the install id, the school and the label, never which
   * room, building, event, subject, notification or time.
   *
   * 1. What the map is for: how the student got there (both trees).
   */
  /** A lesson's room was shown on the map (phone: agenda pin, Trasa, week sheet; extension: the room button). */
  'map_from_lesson',
  /** The map opened from its own tab (phone tab bar, extension sidebar). */
  'map_from_tab',
  /** A teacher's office shown on the map (phone/iPad only: the extension has no person-to-map path). */
  'map_from_person',
  /** An event opened on the map from outside it: a Novinky row, a notification tap, the calendar's day events. */
  'map_from_event',
  /** The map's own search landed on a room. */
  'map_room_searched',
  /** An event opened on the map from anywhere, pins included. THAT one was, never WHICH (event_map_views keeps that, with no install id). */
  'map_event_opened',
  /** A lesson's room resolved to a building or campus only, or to nothing (online rooms excluded). */
  'map_room_not_on_plan',
  /* 2. Whether system notifications work (phone/iPad only: the extension is bell-only). */
  /** The system says notifications are on: a state, read at launch and resume. */
  'notifications_granted',
  /** An exam reminder tapped (exam-opening, and the deadline reminder of your own exam). */
  'notification_tapped_exam',
  /** A Novinky notification tapped (new terms, points, boxes, society events). */
  'notification_tapped_novinky',
  /** A deadline reminder tapped (a closing registration, a box). Your-exam reminders count as `_exam`. */
  'notification_tapped_deadline',
  /* 3. How registration goes (phone/iPad only, like registration itself). */
  /** Registrace was shown. */
  'screen_registration',
  /** A send ended with at least one subject in IS. Never which or how many. */
  'registration_added',
  /** A send ended with at least one subject refused. Never which, how many, or IS's reason. */
  'registration_refused',
  /** A send ended with subjects IS did not answer for (Zkusit znovu). */
  'registration_unsent',
  /** A send went out more than 2 minutes after the window of a subject waiting for it opened: reIS was closed or asleep. */
  'registration_send_late',
  /**
   * A subject's practice test opened in IS (2026-12-10): the extension's
   * záznamník chip and the phone's subject sheet row. Never which test or subject.
   */
  'practice_test_opened',
] as const;

/** Each label must also be in the database whitelist (featureSignalWhitelist.test.ts). */
export type FeatureSignal = (typeof FEATURE_SIGNALS)[number];

/**
 * Whether this build may write a counter at all.
 *
 * `check:app` builds the app and loads it in a real browser, failing the PR if
 * it writes to Supabase — and a dwell timer that fires three seconds after boot
 * is exactly that. A dev server and the deployed Vercel preview are not
 * installs either: `trackDailyUsage` measured the cost of missing this, with
 * all 164 rows ever labelled `platform = 'web'` written by a harness rather
 * than a student.
 */
function writesAllowed(school: School = currentSchool): boolean {
  // A school without the counters (the per-school VŠE build) sends reIS nothing.
  // Both are asked: a count the popup labels with another school is still sent
  // from this build, and the per-school build sends nothing at all.
  if (!currentSchool.has('usageCounts') || !school.has('usageCounts')) return false;
  return !isDemoMode() && !isHarnessEnabled(import.meta.env);
}

/**
 * Latches, not booleans-after-the-fact: a signal already sent this session is
 * not sent again, but a FAILED write releases its latch so one bad moment of
 * campus wi-fi does not cost this install its place in the day's count. Same
 * reasoning as the in-flight promise in `api/feedback.ts`.
 */
/** Keyed `signal@school`: the background can count `school_enabled` for two schools. */
const sentSignals = new Set<string>();
const viewedEvents = new Set<string>();

/** YYYY-MM-DD in the device's own time zone: the day a student lives in. */
function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Test-only: drop the once-per-session latches. */
export function __resetFeatureSignalsForTests(): void {
  sentSignals.clear();
  viewedEvents.clear();
}

/**
 * Count this install for `signal`, at most once per app session.
 *
 * The session latch is what makes the number answer "how many installs did
 * this", rather than "how many times did it happen" — a student who leaves the
 * map and comes back five times is still one install that looked at the map.
 * The database keeps one row per install per day regardless, so a second
 * session tomorrow is counted and a second session today only bumps `hits`.
 *
 * Resolves `false` only when the write was attempted and failed — the one case
 * a caller may want to retry later (the support question's "yes" does). Every
 * other outcome, including a build that never writes and declined consent, is
 * settled and resolves `true`.
 */
export async function trackFeatureSignal(
  signal: FeatureSignal,
  /**
   * The school to label the count with. Only the toolbar popup and the
   * background pass one: they run outside any school's page, so `currentSchool`
   * is MENDELU there (utils/installSchoolMendelu.ts) whatever school the count
   * is about.
   */
  school: School = currentSchool,
  /**
   * `perDay`: latch per calendar day (local date) instead of per app session,
   * for a STATE counted once a day (`notifications_granted`, spec 2026-12-10):
   * an app left alive overnight must count day two. Other labels keep the
   * session latch.
   */
  opts?: { perDay?: boolean }
): Promise<boolean> {
  if (!writesAllowed(school)) return true;
  const latch = opts?.perDay
    ? `${signal}@${school.id}@${localDate(new Date())}`
    : `${signal}@${school.id}`;
  if (sentSignals.has(latch)) return true;
  sentSignals.add(latch);
  // Latched before the await so two concurrent calls cannot both send; released
  // when Firefox's technical-data toggle is off, so turning it on counts again.
  if (!(await hasDataConsent('technicalAndInteraction'))) {
    sentSignals.delete(latch);
    return true;
  }
  try {
    const { error } = await supabase.rpc('track_feature_usage_v2', {
      p_install_id: await getInstallId(),
      p_feature: signal,
      p_school: school.id,
    });
    if (error) {
      sentSignals.delete(latch);
      logError('Api.trackFeatureSignal', new Error(error.message));
      return false;
    }
    return true;
  } catch (err) {
    sentSignals.delete(latch);
    logError('Api.trackFeatureSignal', err);
    return false;
  }
}

/**
 * Bump the map-view counter on one society event, once per DEVICE.
 *
 * The session latch below only keeps one launch from counting twice; the
 * on-device memory (`claimFirstOpen`) is what makes the number "devices that
 * opened this event" rather than "opens". Once per device per event EVER, not
 * per day, even though the rollup row is per day: the day column exists for the
 * trend of FIRST opens, and a second visit tomorrow is the same device. No
 * identifier is added — the memory never leaves the device, so the request is
 * still an event id and nothing else.
 *
 * The view lands in `event_map_views`, a rollup keyed on (event, day), NOT in
 * `view_count` — that is the Novinky feed metric
 * (`services/spolky/spolkyService.ts`), and folding map views into it would
 * silently corrupt a number societies are already shown. Keeping the day is
 * what lets the admin console draw a trend; a bare counter could only ever
 * answer "143 opens, ever".
 */
export async function trackMapEventView(eventId: string): Promise<void> {
  if (!writesAllowed()) return;
  if (viewedEvents.has(eventId)) return;
  viewedEvents.add(eventId);
  // Gated although it carries no identifier: Mozilla counts interaction metrics
  // as technicalAndInteraction data, and the student opened a card, not a
  // counter — the card works without it, so this is no implicit-consent send.
  // Asked BEFORE the device memory, so a refusal does not use up the one count.
  if (!(await hasDataConsent('technicalAndInteraction'))) {
    viewedEvents.delete(eventId);
    return;
  }
  // Already counted on an earlier launch: keep the session latch so the next tap
  // does not even reach the memory.
  if (!(await claimFirstOpen('map_open', eventId))) return;
  try {
    const { error } = await supabase.rpc('increment_event_map_view', { row_id: eventId });
    if (error) {
      viewedEvents.delete(eventId);
      releaseOpen('map_open', eventId);
      logError('Api.trackMapEventView', new Error(error.message));
    } else {
      await confirmOpen('map_open', eventId);
    }
  } catch (err) {
    viewedEvents.delete(eventId);
    releaseOpen('map_open', eventId);
    logError('Api.trackMapEventView', err);
  }
}
