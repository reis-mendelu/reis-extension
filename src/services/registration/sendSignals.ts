import type { RegWindow } from '../../api/registration/types';
import type { RegPick, RegistrationState } from '../../store/slices/registration/registrationTypes';
import { isTime } from './opensAt';
import type { SendResult } from './sendScheduler';

/**
 * What a send says to the registration counters (spec 2026-12-10). Fixed
 * labels only: never which subject, how many, or IS's reason.
 */
export type SendOutcomeSignal =
  'registration_added' | 'registration_refused' | 'registration_unsent';

/** A send this long after its window opened went out because reIS was closed or asleep. */
export const LATE_MS = 2 * 60_000;

/**
 * When the window a pick waits for opened, on IS's clock: IS's own "od …" for
 * it, else its faculty's window, open or not. Null when reIS cannot tell.
 * Not `pickOpensAt`, which answers "now" for an open window: the send is due
 * now, but the window opened when it opened.
 */
function openedAt(p: RegPick, windows: RegWindow[]): number | null {
  if (p.openAt) {
    const at = isTime(p.openAt);
    if (at !== null) return at;
  }
  const own = windows.find((w) => w.faculty !== null && w.faculty === p.faculty);
  return own ? isTime(own.start) : null;
}

/**
 * `registration_send_late`: a pick that was already waiting when its window
 * opened went out more than two minutes after. A pick added after the opening
 * goes at once and is not late, nor is a retry of one IS left unanswered
 * (sendOutcome restarts its wait). A pick from before `waitingSince` existed is
 * never called late: unknown is not late.
 */
export function isLateSend(batch: RegPick[], windows: RegWindow[], sentAt: number): boolean {
  return batch.some((p) => {
    const at = openedAt(p, windows);
    return (
      at !== null && p.waitingSince !== undefined && p.waitingSince < at && sentAt - at > LATE_MS
    );
  });
}

/** How one send ended, from the state it started from and the state it leaves. */
export function sendOutcomeSignals(
  before: RegistrationState,
  result: SendResult,
  after: Pick<RegistrationState, 'added' | 'send'>
): SendOutcomeSignal[] {
  const signals: SendOutcomeSignal[] = [];
  if (after.added.length > 0) signals.push('registration_added');
  if (before.picks.some((p) => result.results[p.code]?.kind === 'refused'))
    signals.push('registration_refused');
  // Only what THIS send left unanswered: an older unsent pick stays listed too.
  if (after.send.unsent.some((c) => !before.send.unsent.includes(c)))
    signals.push('registration_unsent');
  return signals;
}
