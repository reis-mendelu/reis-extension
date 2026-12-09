import type { RegistrationPage } from '../../../api/registration/types';
import type { ExemptionLock } from './registrationTypes';

/**
 * Reads of registrace.pl in the order they began. A žádost's lock is ordered
 * against them by this number, not by a timestamp, which ties within a
 * millisecond.
 */
let seq = 0;
export const nextReadSeq = (): number => ++seq;
export const lastReadSeq = (): number => seq;

/**
 * What a read begun after IS answered says about each lock:
 * - IS still offers the žádost: it did not take it, the lock goes (another try is fine);
 * - IS lists the žádost: it is in, and the lock stays for the run, so no older
 *   page answer (a slow plan or search) can bring the button back;
 * - no row, no žádost: IS said nothing, the lock stays.
 */
export function settleLocks(
  locks: ExemptionLock[],
  page: RegistrationPage,
  readSeq: number
): ExemptionLock[] {
  return locks.flatMap((l) => {
    if (readSeq <= l.at) return [l];
    const kind = page.arch?.find((r) => r.code === l.code)?.exemption?.kind;
    if (kind === 'available') return [];
    if (kind === 'waiting' || kind === 'approved' || kind === 'rejected')
      return [{ ...l, at: Infinity, confirmed: true }];
    return [l];
  });
}
