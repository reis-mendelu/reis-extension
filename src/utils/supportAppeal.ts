import { isBadgeValid } from './supportBadge';
import { SUPPORT_APPEAL_ON } from './supportAppealSwitch';

/**
 * Podpořit reIS, step 2 (spec docs/superpowers/specs/2026-12-01-podporit-reis-design.md):
 * when the phone's Novinky shows a support row. Pure; src/mobile/supportAppeal
 * keeps the log on the device and puts the open row in the store.
 *
 * Three rows, one at a time, each a Novinky row and never a system
 * notification or a pop-up:
 * - **launch**: "reIS teď můžeš podpořit", once, for an install that had reIS
 *   before this code arrived. A semester's first ask replaces it;
 * - **appeal** (Výzva): two windows a year. The first ask of a semester comes
 *   in October or March; after each answer the next comes 7, 14, 14 days later
 *   while the semester lasts (October–December, March–May), at most 4 asks;
 * - **expiry** (Konec odznaku): the first open after a badge ends, once per end.
 *
 * Never the launch or the appeal in the exam period (January, June), in the
 * first 7 days after install, while a badge is valid, or without the store's
 * products. A row stays until it is answered: a tap that opens the sheet, or
 * "Teď ne". Days are Prague calendar days, `YYYY-MM-DD`.
 */

export const MAX_ASKS = 4;
/** The rest before ask 2, 3 and 4, from the answer to the one before. */
export const LADDER_DAYS = [7, 14, 14] as const;
/** No ask before this many days since the install's first day… */
export const INSTALL_QUIET_DAYS = 7;
/** …nor within this many days of answering any support row. */
export const MIN_REST_DAYS = 7;
/** The expiry row only within this many days of the badge's end. */
export const EXPIRY_ROW_DAYS = 14;

export type SupportRowKind = 'launch' | 'appeal' | 'expiry';
export interface SupportRow {
  kind: SupportRowKind;
  /** New for every ask, so a later ask lights the bell again. */
  id: string;
}

/** What the device remembers (IndexedDB `meta`, SUPPORT_APPEAL_KEY). */
export interface AppealLog {
  /** The first day this install ran this code. */
  since: string;
  /** The launch row was shown, or a window ask made it moot. */
  launched: boolean;
  /** The window (`2026-10`, `2027-03`) the asks below belong to. */
  window: string | null;
  asks: number;
  /** The row Novinky shows now, until it is answered. */
  open: SupportRow | null;
  /** The day of the last answer to any support row. */
  lastAnswer: string | null;
  /** The badge end the expiry row was made for. */
  expiryFor: string | null;
  /** The row id Novinky was opened with: the bell no longer counts it. */
  seenId: string | null;
}

export interface AppealContext {
  today: string;
  now: number;
  /** The install's first day of use (the store-rating record's `firstDay`). */
  firstDay: string | null;
  badgeEnd: string | null;
  hasProducts: boolean;
}

const DAY_MS = 86_400_000;

/** Whole days from `a` to `b`; NaN when either is not a day. */
function daysFrom(a: string, b: string): number {
  const parse = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? Date.parse(`${d}T00:00:00Z`) : NaN);
  return Math.round((parse(b) - parse(a)) / DAY_MS);
}

const monthOf = (day: string) => Number(day.slice(5, 7));

/** The Prague calendar day of an instant. */
export function pragueDay(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Prague' }).format(d);
}

export function isExamMonth(day: string): boolean {
  const m = monthOf(day);
  return m === 1 || m === 6;
}

/** The semester window `day` is in, named by its first month; null outside. */
export function windowOf(day: string): string | null {
  const m = monthOf(day);
  const y = day.slice(0, 4);
  if (m >= 10 && m <= 12) return `${y}-10`;
  if (m >= 3 && m <= 5) return `${y}-03`;
  return null;
}

/** The log after an evaluation at a start or resume; `open` is the row. */
export function nextAppealLog(prev: AppealLog | null, c: AppealContext): AppealLog {
  let log: AppealLog = prev ?? {
    since: c.today,
    launched: false,
    window: null,
    asks: 0,
    open: null,
    lastAnswer: null,
    expiryFor: null,
    seenId: null,
  };
  const ask = (row: SupportRow, more: Partial<AppealLog> = {}): AppealLog => ({
    ...log,
    ...more,
    open: row,
  });

  // A supporter is never asked; an open row goes without counting as an answer.
  // Nor is a launch row ever news to them.
  if (isBadgeValid(c.badgeEnd, c.now))
    return log.open || !log.launched ? { ...log, open: null, launched: true } : log;

  // The expiry row, deferred (not spent) while the products are missing.
  const end = c.badgeEnd;
  const endMs = end ? Date.parse(end) : NaN;
  const recent = (e: string | null) => !!e && c.now - Date.parse(e) < EXPIRY_ROW_DAYS * DAY_MS;
  if (end && Number.isFinite(endMs) && log.expiryFor !== end && c.hasProducts && recent(end))
    return ask({ kind: 'expiry', id: `expiry:${end}` }, { expiryFor: end, launched: true });
  if (log.open?.kind === 'expiry') {
    if (recent(log.expiryFor)) return log;
    // Left unanswered: its lapse rests the next ask like an answer.
    log = { ...log, open: null, lastAnswer: c.today };
  }

  const cur = windowOf(c.today);
  // A window's row lasts as long as its window.
  if (log.open?.kind === 'appeal' && log.window !== cur) log = { ...log, open: null };
  if (!c.hasProducts || isExamMonth(c.today)) return log;
  if (!c.firstDay || !(daysFrom(c.firstDay, c.today) >= INSTALL_QUIET_DAYS)) return log;

  const rested = (days: number) =>
    log.lastAnswer === null || daysFrom(log.lastAnswer, c.today) >= days;

  // A semester's first ask, in October or March. It takes the place of a
  // launch row still open, and makes the launch row moot.
  const m = monthOf(c.today);
  if (cur !== null && log.window !== cur && (m === 10 || m === 3) && rested(MIN_REST_DAYS))
    return ask({ kind: 'appeal', id: `appeal:${cur}:1` }, { window: cur, asks: 1, launched: true });
  if (log.open) return log;

  // The ladder, inside the window it started in.
  if (cur !== null && log.window === cur) {
    if (log.asks >= MAX_ASKS) return log;
    const rest = LADDER_DAYS[log.asks - 1] ?? MIN_REST_DAYS;
    if (!rested(Math.max(rest, MIN_REST_DAYS))) return log;
    const asks = log.asks + 1;
    return ask({ kind: 'appeal', id: `appeal:${cur}:${asks}` }, { asks });
  }

  // The launch row: once, for an install that had reIS before this code.
  if (log.launched || !(c.firstDay < log.since) || !rested(MIN_REST_DAYS)) return log;
  return ask({ kind: 'launch', id: 'launch' }, { launched: true });
}

/** "Teď ne", or a tap that opened the sheet. */
export function answerAppealLog(log: AppealLog, today: string): AppealLog {
  return { ...log, open: null, lastAnswer: today };
}

/**
 * Whether Novinky shows the open row right now. Checked at every render, not
 * only when the log is evaluated: a badge bought from Profil, or the clock
 * passing into January, hides it at once.
 */
export function supportRowShows(
  row: SupportRow | null,
  s: { now: number; badgeEnd: string | null; hasProducts: boolean }
): boolean {
  if (!SUPPORT_APPEAL_ON || !row || !s.hasProducts) return false;
  if (isBadgeValid(s.badgeEnd, s.now)) return false;
  return row.kind === 'expiry' || !isExamMonth(pragueDay(new Date(s.now)));
}

/** The row Novinky shows, from the store's state; the same object, so a selector re-renders only on a change. */
export function visibleSupportRow(s: {
  supportRow: SupportRow | null;
  supporterUntil: string | null;
  supportProducts: readonly unknown[];
  now: Date;
}): SupportRow | null {
  const shows = supportRowShows(s.supportRow, {
    now: s.now.getTime(),
    badgeEnd: s.supporterUntil,
    hasProducts: s.supportProducts.length > 0,
  });
  return shows ? s.supportRow : null;
}
