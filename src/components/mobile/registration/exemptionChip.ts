import type { ArchRow } from '../../../api/registration/types';

export type Tone = 'info' | 'success' | 'error';

/** The chip beside the queue place once a žádost went (mockup 10c). */
export function exemptionChip(row: ArchRow): { tone: Tone; key: string } | null {
  const kind = row.exemption?.kind;
  if (kind === 'waiting') return { tone: 'info', key: 'registration.exemption.chipWaiting' };
  if (kind === 'approved') return { tone: 'success', key: 'registration.exemption.chipApproved' };
  if (kind === 'rejected') return { tone: 'error', key: 'registration.exemption.chipRejected' };
  return null;
}

/** A žádost sent in this run that IS does not list yet reads as waiting (the latch). */
export function withSent(row: ArchRow, sent: readonly string[]): ArchRow {
  return row.exemption?.kind === 'available' && sent.includes(row.code)
    ? { ...row, exemption: { kind: 'waiting', label: '', sentOn: null } }
    : row;
}
