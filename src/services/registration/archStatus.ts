import { isOverLimit } from '../../api/registration/exemption';
import type { ArchRow } from '../../api/registration/types';

/**
 * What one subject in IS's arch is, as V pořadí shows it (P4a, P4b). Never a
 * queue place (rule 8): in IS, over the limit, the žádost's own state, or IS's
 * reason in its own words.
 */
export type ArchStatus = 'rejected' | 'overLimit' | 'waiting' | 'isReason' | 'inIs';

const ORDER: ArchStatus[] = ['rejected', 'overLimit', 'waiting', 'isReason', 'inIs'];

/** `pending`: reIS sent a žádost no read has confirmed yet (exemptionChip's withSent). */
export function archStatus(row: ArchRow & { pending?: boolean }): ArchStatus {
  const kind = row.exemption?.kind;
  if (kind === 'rejected') return 'rejected';
  if (kind === 'approved') return 'inIs';
  if (kind === 'waiting' || row.pending) return 'waiting';
  if (row.met !== false) return 'inIs';
  return isOverLimit(row, row.limit, row.rank) ? 'overLimit' : 'isReason';
}

/** What needs the student first, the rest in IS's own order. */
export function sortByStatus<T extends ArchRow>(rows: readonly T[]): T[] {
  const rank = (r: T) => ORDER.indexOf(archStatus(r));
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i)
    .map((x) => x.r);
}
