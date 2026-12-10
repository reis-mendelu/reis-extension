import type { BlockReason } from './blockReasons';
import { formatOpensAtBare } from '../mobile/examOpening';
import { pluralSuffix } from '../plural';

type T = (key: string, params?: Record<string, string | number>) => string;

const opens = (r: BlockReason) => (r.opensAt ? formatOpensAtBare(r.opensAt) : '');

/** A few words for a trailing slot or a tile; a sentence reIS does not know, as IS wrote it. */
export function shortBlockReason(t: T, r: BlockReason): string {
  if (r.kind === 'unknown') return r.text;
  if (r.kind === 'notYetOpen' && !r.opensAt) return r.text;
  return t(`exams.blockReason.short.${r.kind}`, { date: opens(r) });
}

/** The sentence said once for a whole section. */
export function longBlockReason(t: T, r: BlockReason): string {
  if (r.kind === 'unknown') return r.text;
  if (r.kind === 'notYetOpen' && !r.opensAt) return r.text;
  return t(`exams.blockReason.long.${r.kind}`, { date: opens(r) });
}

/** All of a term's reasons in one line, short ones joined. */
export function shortBlockReasons(t: T, reasons: BlockReason[]): string {
  return reasons.map((r) => shortBlockReason(t, r)).join(' · ');
}

/** "Platí pro všech 6 termínů." */
export function allTermsLine(t: T, language: string, count: number): string {
  if (count === 2) return t('exams.blockReason.allTermsTwo');
  return t(`exams.blockReason.allTerms${pluralSuffix(language, count)}`, { count });
}
