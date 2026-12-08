/**
 * When the phone app may ask the OS for its store-rating dialog. Pure, so the
 * whole rule is readable and tested in one place; `src/mobile/storeReview.ts`
 * stores the state and makes the call.
 *
 * Agreed 2026-11-15: only the OS's own dialog (SKStoreReviewController, Play
 * In-App Review), never a "do you like reIS?" screen in front of it that sends
 * only happy students on (Apple 5.6.1 and Google forbid that gating), never an
 * incentive, and only right after something the student came to do went
 * through. These gates are reIS's side; the OS adds its own on top and may
 * still show nothing (Apple: at most 3 times in 365 days).
 *
 * Days are Prague calendar days, `YYYY-MM-DD`, the same day the daily count
 * uses. The record keeps a count of the days used, and the dates of the last
 * ENGAGED_WINDOW_DAYS of them (`recentDays`), which only the open moment needs.
 */

/** The app has been opened on at least this many different days. */
export const MIN_DAYS_USED = 5;
/** …and at least this many days have passed since the first of them. */
export const MIN_DAYS_SINCE_FIRST = 7;
/** reIS asks at most once in this many days, whatever the OS would allow. */
export const ASK_COOLDOWN_DAYS = 120;
/** The file moment waits for this many files opened in reIS's reader, ever. */
export const MIN_FILES_OPENED = 3;
/** A file counts toward them only if the reader was open this long. */
export const MIN_FILE_DWELL_MS = 30_000;

/**
 * The open moment (2026-12-08, Dominik: "we want as many ratings as we can get"):
 * the student has opened reIS on this many different days within the last
 * ENGAGED_WINDOW_DAYS. It stands in for the 5-day and 7-day gates, which a
 * student using reIS three times a week had passed anyway; what held ratings
 * back was how rarely the exam and file moments came up.
 */
export const ENGAGED_DAYS = 3;
export const ENGAGED_WINDOW_DAYS = 7;

export interface StoreReviewState {
  /** The first day this install was counted. For an existing install that is
   *  the first day after the update that brought this code, not its install. */
  firstDay: string;
  lastDay: string;
  daysUsed: number;
  /** The day reIS last asked the OS, or null if it never has. */
  lastAskedDay: string | null;
  /** Files reIS's reader has shown, across days. Absent on a record written
   *  before files were counted, which reads as none. */
  filesOpened?: number;
  /** The days the app was used within the last ENGAGED_WINDOW_DAYS, oldest
   *  first. Absent on a record written before this was kept, which reads as none. */
  recentDays?: string[];
  /** The counter label of an ask the OS took whose count has not reached reIS
   *  yet (`store_review_asked_*`); retried at the next open, then cleared. */
  unreportedAsk?: string | null;
}

const DAY_MS = 86_400_000;

/** Whole days from `a` to `b`; NaN when either is not a `YYYY-MM-DD` day. */
function daysFrom(a: string, b: string): number {
  const parse = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? Date.parse(`${d}T00:00:00Z`) : NaN);
  return Math.round((parse(b) - parse(a)) / DAY_MS);
}

/** The record after the app was used on `today`. Same object if nothing changed. */
export function noteDayUsed(state: StoreReviewState | null, today: string): StoreReviewState {
  if (!state) {
    return {
      firstDay: today,
      lastDay: today,
      daysUsed: 1,
      lastAskedDay: null,
      recentDays: [today],
    };
  }
  // Today already counted, or a clock set back: count nothing.
  if (!(daysFrom(state.lastDay, today) > 0)) {
    // A record from before the dates were kept, already counted today: note
    // today in it, so the update does not cost the first day of the window.
    if (state.recentDays === undefined && state.lastDay === today) {
      return { ...state, recentDays: [today] };
    }
    return state;
  }
  const recentDays = [...(state.recentDays ?? []), today].filter((d) => inWindow(d, today));
  return { ...state, lastDay: today, daysUsed: state.daysUsed + 1, recentDays };
}

/** `day` is today or one of the ENGAGED_WINDOW_DAYS - 1 days before it. */
function inWindow(day: string, today: string): boolean {
  const ago = daysFrom(day, today);
  return ago >= 0 && ago < ENGAGED_WINDOW_DAYS;
}

/** How many different days of the window ending `today` the app was used. */
export function engagedDays(state: StoreReviewState, today: string): number {
  return new Set((state.recentDays ?? []).filter((d) => inWindow(d, today))).size;
}

/**
 * How many files a closed reader session counts for: 1 if it was open for
 * 30 s, else 0. Never more than 1: the iPad reader reports only its total time,
 * and 35 s spread over three quick flips proves no single file was read. A
 * quick "wrong file, close" counts nothing (and so asks nothing).
 */
export function filesToCredit(openMs: number, filesShown: number): number {
  return filesShown >= 1 && openMs >= MIN_FILE_DWELL_MS ? 1 : 0;
}

/** The record after the reader showed `count` more files on `today`. */
export function noteFilesOpened(
  state: StoreReviewState | null,
  today: string,
  count: number
): StoreReviewState {
  const base = state ?? noteDayUsed(null, today);
  if (!Number.isInteger(count) || count < 1) return base;
  return { ...base, filesOpened: (base.filesOpened ?? 0) + count };
}

/**
 * Whether a success moment on `today` may ask the OS for the rating dialog.
 * `needsFiles` is the file moment's extra gate: the 3rd file opened in reIS.
 * `needsEngaged` is the open moment: it replaces the day-count gates.
 */
export function shouldAskForReview(
  state: StoreReviewState | null,
  today: string,
  {
    needsFiles = false,
    needsEngaged = false,
  }: { needsFiles?: boolean; needsEngaged?: boolean } = {}
): boolean {
  if (!state) return false;
  if (needsEngaged) {
    // The open moment: 3 days within a week replace the day-count gates.
    if (engagedDays(state, today) < ENGAGED_DAYS) return false;
  } else {
    if (state.daysUsed < MIN_DAYS_USED) return false;
    if (needsFiles && (state.filesOpened ?? 0) < MIN_FILES_OPENED) return false;
    // A comparison with NaN is false, so a garbled day refuses rather than asks.
    if (!(daysFrom(state.firstDay, today) >= MIN_DAYS_SINCE_FIRST)) return false;
  }
  if (state.lastAskedDay === null) return true;
  return daysFrom(state.lastAskedDay, today) >= ASK_COOLDOWN_DAYS;
}

export function markAsked(state: StoreReviewState, today: string): StoreReviewState {
  return { ...state, lastAskedDay: today };
}
