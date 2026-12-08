import { getPlatform } from '../platform';
import { isDemoMode } from '../errors/demoMode';
import { logError } from '../utils/reportError';
import type { FeatureSignal } from '../api/featureUsage';
import { read, serially } from './storeReviewRecord';
import { reportAsk, sendUnreportedAsk } from './storeReviewCount';
import { IndexedDBService, STORE_REVIEW_KEY } from '../services/storage/IndexedDBService';
import {
  markAsked,
  noteDayUsed,
  engagedDays,
  ENGAGED_DAYS,
  filesToCredit,
  noteFilesOpened,
  shouldAskForReview,
} from '../utils/storeReviewDecision';

/**
 * The OS's store-rating dialog on the phone and iPad. The rule for WHEN is in
 * utils/storeReviewDecision.ts; this file keeps the record and asks the OS.
 *
 * The record stays in IndexedDB on the device. Whether the student rated, or
 * even saw a dialog, is never known — neither OS tells the app. The only thing
 * that reaches reIS is the install-level counter that reIS ASKED (2026-11-30:
 * `store_review_asked_*`, one label per moment), never the record itself.
 *
 * Some callers are shared code (useExamActions), so every
 * entry point returns early outside Capacitor, and the plugin is imported
 * dynamically so it never enters the extension's static graph.
 */

/**
 * The success moments that may ask. One switch per moment, so choosing where
 * the dialog appears is an edit to this table, not a hunt through callers.
 */
export const STORE_REVIEW_MOMENTS = {
  /** A manual exam registration IS confirmed (useExamActions.handleRegister). */
  exam_registered: true,
  /**
   * reIS's PDF reader closed after 30 s or more, once 3 such sessions have
   * been counted in all (storeReviewAfterReaderClosed). Asked after the reader is gone, never as a
   * file opens. Only the readers count: a file handed to the iOS share sheet or
   * saved into Android's Downloads never shows in reIS, and the share sheet can
   * send the student into another app, where an ask would be wasted.
   */
  file_reader_closed: true,
  /**
   * The first open of a day on which the student has used reIS on 3 different
   * days within the last 7 (noteAppUsedToday). Added 2026-12-08 because the
   * exam and file moments reach few students; this one reaches everyone who
   * comes back regularly. Not tied to something the student just did, so it
   * waits for the home screen and for the app to still be in front.
   */
  engaged_open: true,
} as const;
export type StoreReviewMoment = keyof typeof STORE_REVIEW_MOMENTS;

const ASKED_SIGNAL: Record<StoreReviewMoment, FeatureSignal> = {
  exam_registered: 'store_review_asked_exam',
  file_reader_closed: 'store_review_asked_file',
  engaged_open: 'store_review_asked_open',
};

/** Lets the success toast land and the sheet close before the OS dialog. */
export const ASK_DELAY_MS = 1500;
/** The open moment first lets the home screen load and the student look at it.
 *  It is the only wait: unlike a success moment there is no toast to let land. */
export const ENGAGED_OPEN_DELAY_MS = 4000;

const KEY = STORE_REVIEW_KEY;

/** Prague calendar day, the day the daily count uses. */
function today(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function applies(): boolean {
  try {
    return getPlatform().kind === 'capacitor' && !isDemoMode();
  } catch {
    // No platform installed (a test, a bare page): not the app, so never ask.
    return false;
  }
}

/** Counts today as a day of use. Called at boot and on every resume. */
export async function noteAppUsedToday(): Promise<void> {
  if (!applies()) return;
  try {
    await serially(async () => {
      const before = await read();
      const after = noteDayUsed(before, today());
      if (after !== before) {
        await IndexedDBService.set('meta', KEY, after);
        // A new day, and the first open of it: the one chance of the open moment.
        if (engagedDays(after, today()) >= ENGAGED_DAYS) scheduleOpenAsk();
      }
    });
    await sendUnreportedAsk();
  } catch (e) {
    logError('Mobile.storeReview.noteDay', e);
  }
}

/**
 * Asks a few seconds after the open. maybeAskForStoreReview checks that reIS is
 * still the app in front at the moment it commits the ask (see there).
 */
function scheduleOpenAsk(): void {
  setTimeout(() => void maybeAskForStoreReview('engaged_open'), ENGAGED_OPEN_DELAY_MS);
}

/**
 * The OS shows its dialog to the foreground app only, and an ask is written
 * down as made while nothing showed, costing 120 days: so the open moment,
 * which is not tied to something the student just did, asks only while reIS is
 * in front.
 */
function inBackground(): boolean {
  return typeof document !== 'undefined' && document.visibilityState !== 'visible';
}

/**
 * One ask at a time: two successes in a row must not stack two dialogs. A
 * module-level latch, like the plugin-availability caches elsewhere in mobile/:
 * it is not app state anything renders, and it has to span the 1.5 s timer.
 */
let asking = false;

/**
 * Called right after a success moment. Returns whether it asked the OS — which
 * is not whether a dialog appeared: the OS decides that and does not say.
 */
export async function maybeAskForStoreReview(moment: StoreReviewMoment): Promise<boolean> {
  if (!STORE_REVIEW_MOMENTS[moment] || !applies() || asking) return false;
  asking = true;
  try {
    const ask = await serially(async () => {
      const state = await read();
      const day = today();
      const needsFiles = moment === 'file_reader_closed';
      const needsEngaged = moment === 'engaged_open';
      if (!state || !shouldAskForReview(state, day, { needsFiles, needsEngaged })) return false;
      // Checked here, right before the ask is written down, and the OS is then
      // asked with no further wait: nothing can send the app away in between.
      if (needsEngaged && inBackground()) return false;
      // Written BEFORE the OS is asked, so a crash or a rejection cannot turn
      // into an ask on every following success.
      await IndexedDBService.set('meta', KEY, markAsked(state, day));
      return true;
    });
    if (!ask) {
      asking = false;
      return false;
    }
  } catch (e) {
    asking = false;
    logError('Mobile.storeReview', e);
    return false;
  }
  const delay = moment === 'engaged_open' ? 0 : ASK_DELAY_MS;
  setTimeout(() => {
    void import('@capacitor-community/in-app-review')
      .then(({ InAppReview }) => InAppReview.requestReview())
      // Counted once the OS took the ask (Android rejects outside Play). It is the
      // ask that is counted, never whether a dialog appeared or a rating followed.
      .then(() => reportAsk(ASKED_SIGNAL[moment]))
      // Android rejects on any build not installed from Play.
      .catch((e: unknown) => logError('Mobile.storeReview', e))
      .finally(() => {
        asking = false;
      });
  }, delay);
  return true;
}

/**
 * The file moment. Called once reIS's reader has closed and the screen under it
 * is back: the iPad's PencilKit reader resolves its `open` on Close; the pdf.js
 * viewer on the phone reports when it is closed or its sheet goes (Android
 * Back). `openMs` is how long the reader was up (for pdf.js, from the document
 * loading), `filesShown` how many files it showed (the PencilKit sidebar can show
 * several). A session under 30 s counts nothing and asks nothing, so closing
 * file 3 to open file 4 never brings up stars.
 */
export async function storeReviewAfterReaderClosed(
  openMs: number,
  filesShown: number
): Promise<boolean> {
  if (!applies()) return false;
  const credited = filesToCredit(openMs, filesShown);
  if (credited === 0) return false;
  try {
    await serially(async () => {
      const before = await read();
      const after = noteFilesOpened(before, today(), credited);
      if (after !== before) await IndexedDBService.set('meta', KEY, after);
    });
  } catch (e) {
    logError('Mobile.storeReview.noteFile', e);
    return false;
  }
  return maybeAskForStoreReview('file_reader_closed');
}
