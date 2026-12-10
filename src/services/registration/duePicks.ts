import type { RegPick, RegistrationState } from '../../store/slices/registration/registrationTypes';
import { pickOpensAt } from './opensAt';

/** IS's clock: the phone's plus the measured offset. */
function isNow(offset: number): number {
  return Date.now() + offset;
}

/**
 * Picks that can be sent, with when: not the ones the last send left unsent
 * (Claude's call 2). A companion goes with its waiting lead, or alone once the
 * lead is registered; never without either.
 */
export function duePicks(
  s: RegistrationState,
  now: number = isNow(s.clockOffset)
): { p: RegPick; at: number }[] {
  const windows = s.page?.windows ?? [];
  const arch = new Set((s.page?.arch ?? []).map((r) => r.code));
  const sendable = s.picks.filter((p) => !s.send.unsent.includes(p.code));
  const at = (p: RegPick) => pickOpensAt(p, windows, now);
  return sendable
    .map((p) => {
      if (!p.after || arch.has(p.after)) return { p, at: at(p) };
      const lead = sendable.find((x) => x.code === p.after);
      return { p, at: lead ? at(lead) : null };
    })
    .filter((x): x is { p: RegPick; at: number } => x.at !== null);
}

/** How many picks the scheduler would send now: Odeslání only when one is (review #872). */
export function dueNowCount(s: RegistrationState): number {
  // One clock read for both: an open window's `at` is `now`, and a second
  // read a millisecond later would leave it uncounted.
  const now = isNow(s.clockOffset);
  return duePicks(s, now).filter((d) => d.at <= now).length;
}
