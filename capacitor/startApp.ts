// Imported for its side effect, exactly as the entry does: this module is
// reachable from tests that do not go through `main.capacitor`, and
// `fetchWithAuth` reads `getPlatform().kind` to choose its transport. ES modules
// evaluate once, so the entry importing it first still decides the ordering.
import './installCapacitorPlatform';

import { SplashScreen } from '@capacitor/splash-screen';
import { App as CapApp } from '@capacitor/app';
import { resolveNativeEduroamSupport } from '@/mobile/eduroamNative';
import { installMobileActionHandler } from '@/mobile/actionHandler';
import { installExternalLinkHandler } from '@/mobile/openExternal';
import { installCalendarResumeReset } from '@/mobile/calendarResume';
import { promptSessionRecovery } from '@/mobile/sessionRecovery';
import { setSessionExpiredHandler } from '@/services/sessionExpiry';
import { setDemoErrorHandler } from '@/utils/reportError';
import { handleDemoError } from '@/mobile/demoToast';
import { useAppStore } from '@/store/useAppStore';
import { RAIL_MIN_WIDTH } from '@/utils/mapRail';
import { trackDailyUsage } from '@/api/feedback';
import { installExamReminders } from '@/mobile/examReminders';
import { noteAppUsedToday } from '@/mobile/storeReview';
import { installNotificationTaps } from '@/mobile/notificationTaps';
import { startBackgroundCheck } from '@/mobile/backgroundCheckNative';
import { installNovinkyNotifications } from '@/mobile/novinkyNotifications';
import { installDeadlineReminders } from '@/mobile/deadlineReminders';
import { checkAppUpdate } from '@/mobile/appUpdate';
import { loadSupport, recoverSupportPurchases } from '@/mobile/support';
import {
  askAfterFirstRegistration,
  refreshNotificationStatus,
} from '@/mobile/notificationPermission';

/**
 * Whether `entrypoints/main/main` has been evaluated.
 *
 * A dynamic import runs a module once; the second `await import(...)` resolves
 * from cache and renders nothing. So after the app has mounted, "start the demo
 * from here" is a button that cannot work — it would unmount the failure screen
 * and leave a blank page. Past that point a reload is the only real recovery,
 * and the screen offers only that.
 */
let appMounted = false;

/** Read by the failure screen to decide whether a demo route still exists. */
export function hasAppMounted(): boolean {
  return appMounted;
}

/**
 * Everything after a session exists — or after someone chose the demo.
 *
 * Extracted rather than duplicated for the demo path: the order below is
 * load-bearing and each step carries a comment saying why it sits where it
 * does. Two copies would drift on the first change.
 */
export async function startApp({ demo }: { demo: boolean }): Promise<void> {
  // Before the React root: the app posts REIS_ACTION as soon as it renders
  // (a watchdog exam refresh, a tapped download), and with no responder those
  // sit until the 30 s timeout. Installing first means none are missed.
  installMobileActionHandler();

  // Before the React root too: a target="_blank" link that slips through opens
  // in the SYSTEM BROWSER, which has no IS session, so the student lands on a
  // login page instead of their document. One document-level interceptor
  // covers every such link rather than an edit per call site — a list of these
  // has already gone stale three times in the plan.
  installExternalLinkHandler();

  // The sync reports a lapsed session through a registry it can depend on
  // without dragging this prompt into the extension's content script. Nothing
  // registers a handler there, so nothing happens there.
  setSessionExpiredHandler(promptSessionRecovery);

  // Same inversion, same reason: logError is called from everywhere including
  // the content script, so demoToast — and through it sonner — must not be
  // reachable from it by a static import. The extension itself never enters
  // demo mode, so it registering nothing costs it nothing. (Demo mode is no
  // longer Capacitor-only, though: the deployed web preview registers the
  // same handler early, in dev/earlyDemoMode.ts, for the same reason.)
  setDemoErrorHandler(handleDemoError);

  // Before the root renders, for the same reason as hydrateWelcome below: the
  // welcome screen's eduroam card and the eduroam sheet both read the answer
  // synchronously while rendering, and only the native half knows it. On a Mac
  // it is what turns the one-tap card into the profile download that macOS can
  // actually install. Never throws — see resolveNativeEduroamSupport.
  await resolveNativeEduroamSupport();

  // Before the root renders, so the first frame is already either the welcome
  // or the app — never the app with the welcome flashing over it a tick later.
  await useAppStore.getState().hydrateWelcome({ demo });
  // Beside it, so the calendar's first frame already knows whether to teach the
  // pull. A failed read leaves it null, which simply never plays the hint.
  await useAppStore
    .getState()
    .hydratePullHint({ demo })
    .catch(() => {});
  // And Den or Týden, so the calendar's first frame is the remembered view
  // rather than Den swapping to Týden a tick in. `wide` is the iPad test the
  // layout itself uses (useWideViewport): with nothing remembered it opens on
  // Týden.
  await useAppStore
    .getState()
    .hydrateCalendarView({
      demo,
      wide: window.matchMedia(`(min-width: ${RAIL_MIN_WIDTH}px)`).matches,
    })
    .catch(() => {});

  // Dynamic import on purpose: this module renders the React root on
  // evaluation, so a static import would boot the app BEFORE a session exists
  // and every sync request would fail its auth check.
  await import('@/entrypoints/main/main');
  appMounted = true;
  await SplashScreen.hide();

  // Before the demo return: the reviewer's calendar goes back to today on a
  // reopen too. Nothing above sets the calendar's day, so nothing races it.
  installCalendarResumeReset();

  // Podpořit reIS: the kept badge and the store's products. Before the demo
  // return: App Review signs in through the demo and must be able to find and
  // buy the products. No products, no chip (the store is the switch).
  void loadSupport();

  // Demo data is seeded, static and complete. Syncing would only produce
  // failed IS requests, and fetchWithAuth throws DemoModeError anyway.
  if (demo) return;

  // "Za chvíli se otvírá zkouška" (spec 2026-10-20). After the demo return:
  // the demo's exams are seeded, and a reviewer's phone must not be reminded of
  // them. Reschedules on every exam sync from here on.
  // One tap listener for every reIS notification, before the features that
  // post them: a cold-start tap reaches only the first listener registered.
  installNotificationTaps();
  installExamReminders();

  // A day of use for the store-rating gates (utils/storeReviewDecision.ts).
  // After the demo return, so App Review's demo build never becomes eligible;
  // again on every resume below, for the same reason the daily count is.
  void noteAppUsedToday();

  // Novinky's news rows (new exam dates, points, boxes, society events) as
  // system notifications, 1:1. After the demo return (the demo never syncs,
  // so it has nothing new) and before the sync starts.
  installNovinkyNotifications();
  // "Zítra: zkouška", "přihlašování končí", "odevzdání do zítra": scheduled
  // ahead, so they arrive with reIS closed. After the demo return, like the rest.
  installDeadlineReminders();

  // Whether the phone lets reIS notify at all, in the store for Nastavení and
  // the bell's banner (a student once ran for weeks with it off and no sign of
  // it). The system dialog itself waits for the first exam registration, when
  // a reminder means something; after a refusal the banner takes over.
  void refreshNotificationStatus();
  askAfterFirstRegistration();

  // Android only: arms the background check that notifies while the app is
  // closed, and names its channels. After the demo return, like the rest.
  void startBackgroundCheck();

  // "Nová verze reISu" in Novinky when the store has a newer build; again on resume.
  void useAppStore.getState().loadAppUpdateSeen();
  void checkAppUpdate();

  // In the extension the CONTENT SCRIPT drives this and posts results into the
  // iframe. Capacitor has neither, so the app drives its own sync; sendToIframe
  // loops the results back to this same window, where useAppLogic's existing
  // handler consumes them unchanged.
  // startSyncService fires an immediate boot sync and then sets the
  // SYNC_INTERVAL timer — no separate first call needed.
  const { requestSync, startSyncService } = await import('@/injector/syncGate');
  const { MIN_SYNC_GAP } = await import('@/injector/config');
  startSyncService();

  // IS's session is a sliding inactivity window, so a returning student is
  // usually still authenticated — refresh on resume rather than only at boot.
  //
  // Through the gate, not straight into syncAllData: unconditionally, this cost
  // a full ~120-request crawl every time the student tabbed away and back, even
  // for ten seconds. MIN_SYNC_GAP collapses those; a resume after a real
  // absence still syncs.
  void CapApp.addListener('resume', () => {
    // Back from system Settings, perhaps with the switch flipped.
    void refreshNotificationStatus();
    void requestSync('resume');
    // Fetch-once-at-startup is stale forever in a long-lived Capacitor process:
    // a society's new, moved or cancelled event would never reach it. Gap-limited
    // like the IS sync, so tabbing away and back does not refetch every time.
    // The societies catalog rides on this too — reloadMapEvents loads it beside
    // the events — so it gets the same gap and no request of its own.
    void useAppStore.getState().refreshMapEventsIfStale(MIN_SYNC_GAP);
    // The jídelníček has the same fetch-once problem, worse: a boot fetch that
    // failed (the app started while the phone dozed) was never retried, so the
    // chef hat and the menu card stayed gone for the session.
    void useAppStore.getState().refreshMenuIfStale(MIN_SYNC_GAP);
    // A second chance for `loadContext()` if it lost the boot race against
    // `getUserParams()` — the event audience reads the faculty it sets.
    if (!useAppStore.getState().contextResolved) void useAppStore.getState().loadContext();
    // Returning to the app is a day of use: this process can outlive many
    // days, and only boots used to be counted. Writes at most once a day.
    void trackDailyUsage();
    void noteAppUsedToday();
    void checkAppUpdate();
    // Products that did not load at boot (offline, the store slow to answer)
    // get another chance, so the Podpořit chip is not gone for the session.
    // A payment approved while reIS was away shows here: on iOS from the Apple
    // ID's history (Ask to Buy), on Android granted and consumed before Play's
    // three-day refund.
    if (!useAppStore.getState().supportProducts.length) void loadSupport();
    else void recoverSupportPurchases();
  });
}
