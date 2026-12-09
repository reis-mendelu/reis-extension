import type { ArchRow } from '../../../api/registration/types';
import type { ExemptionLock } from '../../../store/slices/registration/registrationTypes';

export type Tone = 'info' | 'success' | 'error';

/** The chip beside the queue place once a žádost went (mockup 10c). */
export function exemptionChip(row: ArchRow): { tone: Tone; key: string } | null {
  const kind = row.exemption?.kind;
  if (kind === 'waiting') return { tone: 'info', key: 'registration.exemption.chipWaiting' };
  if (kind === 'approved') return { tone: 'success', key: 'registration.exemption.chipApproved' };
  if (kind === 'rejected') return { tone: 'error', key: 'registration.exemption.chipRejected' };
  return null;
}

/** An arch row as the screen shows it: `pending` while reIS's own send is unsettled. */
export type ShownArchRow = ArchRow & { pending?: boolean };

/**
 * A žádost sent in this run that no read since has settled (the lock): not
 * "Odesláno", which only IS can say, and no second button.
 */
export function withSent(row: ArchRow, locks: readonly ExemptionLock[]): ShownArchRow {
  const lock = locks.find((l) => l.code === row.code);
  if (row.exemption?.kind !== 'available' || !lock) return row;
  // IS listed it on a read after the POST: an older page answer does not undo that.
  return lock.confirmed
    ? { ...row, exemption: { kind: 'waiting', label: '', sentOn: null } }
    : { ...row, pending: true };
}
