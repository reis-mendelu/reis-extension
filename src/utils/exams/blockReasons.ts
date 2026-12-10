import type { ExamSection, ExamTerm } from '../../types/exams';
import { parseRegistrationStart } from '../termUtils';
import { isJustOpened } from './registrationOpening';

/**
 * Why IS will not let the student sign up for a term, read from IS's own
 * "Zobrazit důvod" page at sync (services/sync/examBlockReasons) and kept on
 * the term as IS's sentences (`ExamTerm.blockReasons`).
 *
 * The sentences are stored raw and sorted here, at render: a better mapping
 * later needs no new fetch, and a sentence reIS does not know is shown as IS
 * words it.
 */
export type BlockReasonKind =
  'noCredit' | 'otherTerm' | 'full' | 'notYetOpen' | 'attempts' | 'unknown';

export interface BlockReason {
  kind: BlockReasonKind;
  /** IS's sentence, verbatim. */
  text: string;
  /** For `notYetOpen`: when IS says registration opens. */
  opensAt?: Date;
}

// The five sentences seen on 35 real terms (2026-12-10). Matched on their
// opening words: the rest of a sentence can carry a date.
const MATCHERS: [BlockReasonKind, RegExp][] = [
  ['noCredit', /^Nemáte udělen úspěšný zápočet/i],
  ['otherTerm', /^Existuje přihlášení na termín stejného druhu/i],
  ['full', /^Tento termín je již obsazený/i],
  ['notYetOpen', /^Na tento termín se ještě nelze přihlašovat/i],
  ['attempts', /^Nevyhovující typ termínu/i],
];

export function classifyBlockReason(text: string): BlockReason {
  const kind = MATCHERS.find(([, re]) => re.test(text))?.[0] ?? 'unknown';
  if (kind !== 'notYetOpen') return { kind, text };
  const m = text.match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s+(\d{1,2}):(\d{2})/);
  const opensAt = m
    ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), Number(m[4]), Number(m[5]))
    : undefined;
  return { kind, text, opensAt };
}

/**
 * "Not open yet" and "full" have their own display (otevírá se / Plno) and
 * leave the term where it was. Every other reason keeps the student off it.
 */
const STOPS = (r: BlockReason) => r.kind !== 'notYetOpen' && r.kind !== 'full';

/**
 * The reasons that still apply. None once IS offers a sign-up: a granted
 * zápočet wins over anything reIS remembers. In the student's own registered
 * section "you have another term" is the card itself, so it is left out.
 */
export function termBlockReasons(term: ExamTerm, section?: ExamSection): BlockReason[] {
  if (term.canRegisterNow || !term.blockReasons?.length) return [];
  const all = term.blockReasons.map(classifyBlockReason);
  return section?.status === 'registered' ? all.filter((r) => r.kind !== 'otherTerm') : all;
}

const isFull = (term: ExamTerm) =>
  !!term.full ||
  !!(term.capacity && term.capacity.occupied + (term.capacity.reserve ?? 0) >= term.capacity.total);

const at = (s?: string) => (s ? parseRegistrationStart(s) : null);

/**
 * The student cannot sign up for this term, for a reason other than "not open
 * yet" or "full". True for "Kam se přihlásit nemohu?" (table_3), for a stopping
 * reason read from IS, and for a "Kam se mohu přihlásit" row that has IS's
 * reason link and no sign-up link with nothing that explains it NOW: that row
 * used to show nothing at all. A remembered "not open yet" or "full" explains
 * the missing link only while it is still true, so a term that opened (or got
 * a free seat) and still offers no sign-up is blocked, not blank.
 */
export function isTermBlocked(term: ExamTerm, now: Date, section?: ExamSection): boolean {
  if (term.canRegisterNow) return false;
  if (term.cannotRegister) return true;
  if (termBlockReasons(term, section).some(STOPS)) return true;
  if (!term.blockReasonUrl) return false;
  const start = at(term.registrationStart);
  const end = at(term.registrationEnd);
  const opensLater = !!start && (start.getTime() > now.getTime() || isJustOpened(term, now));
  const closed = !!end && end.getTime() < now.getTime();
  return !isFull(term) && !opensLater && !closed;
}

/**
 * A remembered reason that is no longer true: "not open yet" past its opening,
 * or "full" on a term with a free seat. The sync asks IS again rather than
 * keep it for the rest of the 24 h.
 */
export function blockReasonsOutdated(term: ExamTerm, reasons: string[], now: Date): boolean {
  return reasons
    .map(classifyBlockReason)
    .some(
      (r) =>
        (r.kind === 'notYetOpen' && !!r.opensAt && r.opensAt.getTime() <= now.getTime()) ||
        (r.kind === 'full' && !isFull(term))
    );
}

/** Every term of the section is blocked: it goes under "Nelze se přihlásit". */
export function isSectionBlocked(section: ExamSection, now: Date): boolean {
  return section.terms.length > 0 && section.terms.every((t) => isTermBlocked(t, now, section));
}

/** Two reasons are the same when they say the same thing; a dated or unknown one by its words. */
const reasonKey = (r: BlockReason) =>
  r.kind === 'unknown' || r.kind === 'notYetOpen' ? r.text : r.kind;

/**
 * The reasons every term of a blocked section has, said once for the section
 * ("Nemáš zápočet" on all six, even when two of them add "Jiný typ pokusu");
 * null when no reason is common to all, or one term's could not be read.
 */
export function sharedSectionReasons(section: ExamSection, now: Date): BlockReason[] | null {
  if (!isSectionBlocked(section, now)) return null;
  const sets = section.terms.map((t) => termBlockReasons(t, section));
  if (sets.some((rs) => rs.length === 0)) return null;
  const [first = [], ...rest] = sets;
  const shared = first.filter((r) =>
    rest.every((rs) => rs.some((o) => reasonKey(o) === reasonKey(r)))
  );
  return shared.length > 0 ? shared : null;
}

/** A term's reasons minus those the card already says once for every term. */
export function reasonsBeyond(reasons: BlockReason[], shared: BlockReason[]): BlockReason[] {
  const said = new Set(shared.map(reasonKey));
  return reasons.filter((r) => !said.has(reasonKey(r)));
}
