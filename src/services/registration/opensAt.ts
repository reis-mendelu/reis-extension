import type { RegWindow } from '../../api/registration/types';
import { parseRegistrationStart } from '../../utils/termUtils';

/** IS's "DD.MM.YYYY HH:MM" as ms, read as Prague wall time on a phone set to it. */
export function isTime(text: string): number | null {
  const d = parseRegistrationStart(text);
  const ms = d?.getTime();
  return ms !== undefined && Number.isFinite(ms) ? ms : null;
}

export interface Openable {
  faculty: string | null;
  openAt: string | null;
}

/**
 * When a pick can be sent (Claude's call 1: the opening belongs to the
 * subject's catalogue faculty). Order:
 * 1. IS's own "bude jej možné přidat od …" for this subject, once IS said it;
 * 2. its faculty's window (an open one: now);
 * 3. faculty unknown: the earliest announced window, or now when none is
 *    announced. A "not yet" from IS then corrects it (1).
 * Returns null when the pick's window has already closed.
 */
export function pickOpensAt(pick: Openable, windows: RegWindow[], now: number): number | null {
  if (pick.openAt) {
    const at = isTime(pick.openAt);
    if (at !== null) return at;
  }
  const own = windows.find((w) => w.faculty !== null && w.faculty === pick.faculty);
  if (own) {
    const end = isTime(own.end);
    if (end !== null && end < now) return null;
    if (own.open) return now;
    return isTime(own.start) ?? now;
  }
  const upcoming = windows
    .filter((w) => !w.open)
    .map((w) => isTime(w.start))
    .filter((t): t is number => t !== null)
    .sort((a, b) => a - b);
  return upcoming[0] ?? now;
}

/** The next window still to open, for the banner. */
export function nextOpening(windows: RegWindow[], now: number): RegWindow | null {
  return (
    windows
      .filter((w) => !w.open && (isTime(w.start) ?? 0) > now)
      .sort((a, b) => (isTime(a.start) ?? 0) - (isTime(b.start) ?? 0))[0] ?? null
  );
}

/** Whether a window is announced or open right now: what shows the Předměty row. */
export function hasLiveWindow(windows: RegWindow[], now: number): boolean {
  return windows.some((w) => (isTime(w.end) ?? 0) >= now);
}
