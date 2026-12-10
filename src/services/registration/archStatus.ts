import { isOverLimit } from '../../api/registration/exemption';
import type { ArchRow } from '../../api/registration/types';

/**
 * What one subject in IS's arch is, as V pořadí shows it (P4a, P4b). Never a
 * queue place (rule 8): in IS, over the limit, the žádost's own state, or IS's
 * reason in its own words. `unknown` is a Stav icon reIS does not know
 * (met: null): it says nothing rather than "✓ v IS".
 */
export type ArchStatus = 'rejected' | 'overLimit' | 'waiting' | 'isReason' | 'inIs' | 'unknown';

/** Unknown sits with inIs: nothing to do there that reIS can tell, so IS's own order. */
const ORDER: ArchStatus[] = ['rejected', 'overLimit', 'waiting', 'isReason', 'inIs'];
const rankOf = (s: ArchStatus) => ORDER.indexOf(s === 'unknown' ? 'inIs' : s);

/** `pending`: reIS sent a žádost no read has confirmed yet (exemptionChip's withSent). */
export function archStatus(row: ArchRow & { pending?: boolean }): ArchStatus {
  const kind = row.exemption?.kind;
  if (kind === 'rejected') return 'rejected';
  if (kind === 'approved') return 'inIs';
  if (kind === 'waiting' || row.pending) return 'waiting';
  if (row.met === true) return 'inIs';
  if (row.met === null) return 'unknown';
  return isOverLimit(row, row.limit, row.rank) ? 'overLimit' : 'isReason';
}

/** What needs the student first, the rest in IS's own order. */
export function sortByStatus<T extends ArchRow>(rows: readonly T[]): T[] {
  const rank = (r: T) => rankOf(archStatus(r));
  return rows
    .map((r, i) => ({ r, i }))
    .sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i)
    .map((x) => x.r);
}
