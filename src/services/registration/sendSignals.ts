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
 * When the pick could first be sent, on IS's clock: its faculty window's own
 * `start`, open or not, or IS's own later "od …" for it when IS named one (a
 * send at that time is on time, not late). Null when reIS cannot tell.
 * Not `pickOpensAt`, which answers "now" for an open window: the send is due
 * now, but the window opened when it opened (spec 2026-12-10).
 */
function openedAt(p: RegPick, windows: RegWindow[]): number | null {
  const own = windows.find((w) => w.faculty !== null && w.faculty === p.faculty);
  const start = own ? isTime(own.start) : null;
  const isOwn = p.openAt ? isTime(p.openAt) : null;
  if (start === null) return isOwn;
  return isOwn === null ? start : Math.max(start, isOwn);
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
  // Only a pick of THIS send that IS left unanswered (sendOutcome's unsent
  // branch): `send.unsent` and `send.phase` also carry earlier sends' leftovers.
  if (after.send.unsent.some((c) => c in result.results)) signals.push('registration_unsent');
  return signals;
}
