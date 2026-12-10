import { describe, it, expect } from 'vitest';
import {
  classifyBlockReason,
  isTermBlocked,
  isSectionBlocked,
  blockReasonsOutdated,
  sharedSectionReasons,
  reasonsBeyond,
  termBlockReasons,
} from '../blockReasons';
import type { ExamSection, ExamTerm } from '../../../types/exams';

const NOW = new Date(2026, 11, 10, 12, 0);
const URL = 'https://is.mendelu.cz/auth/student/terminy_seznam.pl?termin=1;zobraz_duvod=1;lang=cz';
const NO_CREDIT = 'Nemáte udělen úspěšný zápočet, proto se na termín nemůžete přihlásit.';
const OTHER_TERM = 'Existuje přihlášení na termín stejného druhu, ze kterého se lze odhlásit.';
const FULL = 'Tento termín je již obsazený.';
const NOT_YET =
  'Na tento termín se ještě nelze přihlašovat. Přihlášení bude možné od 11. 12. 2026 09:00.';
const ATTEMPTS = 'Nevyhovující typ termínu z důvodu nevhodného nebo vyčerpaného počtu pokusů.';

const term = (over: Partial<ExamTerm> = {}): ExamTerm => ({
  id: '1',
  date: '07.01.2027',
  time: '18:00',
  capacity: { occupied: 0, total: 73, raw: '0/73' },
  registrationStart: '01.12.2026 09:00',
  registrationEnd: '06.01.2027 20:00',
  canRegisterNow: false,
  blockReasonUrl: URL,
  ...over,
});

const section = (terms: ExamTerm[], status: ExamSection['status'] = 'open'): ExamSection => ({
  id: 's',
  name: 'Zkouška',
  type: 'exam',
  status,
  terms,
});

describe('classifyBlockReason — the five sentences IS gives', () => {
  it.each([
    [NO_CREDIT, 'noCredit'],
    [OTHER_TERM, 'otherTerm'],
    [FULL, 'full'],
    [NOT_YET, 'notYetOpen'],
    [ATTEMPTS, 'attempts'],
    ['Termín je vyhrazen pro jiný obor.', 'unknown'],
  ])('%s → %s', (text, kind) => {
    expect(classifyBlockReason(text).kind).toBe(kind);
  });

  it('reads the opening moment out of "not yet open"', () => {
    expect(classifyBlockReason(NOT_YET).opensAt).toEqual(new Date(2026, 11, 11, 9, 0));
  });

  it('keeps the text as IS wrote it', () => {
    expect(classifyBlockReason('Termín je vyhrazen.').text).toBe('Termín je vyhrazen.');
  });
});

describe('isTermBlocked', () => {
  it('a term IS offers a sign-up for is never blocked, whatever reIS remembers', () => {
    expect(isTermBlocked(term({ canRegisterNow: true, blockReasons: [NO_CREDIT] }), NOW)).toBe(
      false
    );
  });

  it('"Kam se přihlásit nemohu?" (table_3) is blocked', () => {
    expect(isTermBlocked(term({ cannotRegister: true, blockReasonUrl: undefined }), NOW)).toBe(
      true
    );
  });

  // The table_2 bug: a "Kam se mohu přihlásit" row with a reason link and no
  // sign-up link used to show nothing at all.
  it('a table_2 term with a reason link, no sign-up and no reason read yet is blocked', () => {
    expect(isTermBlocked(term(), NOW)).toBe(true);
  });

  it('…but not when it simply has not opened yet: that keeps its "otevírá se"', () => {
    expect(isTermBlocked(term({ registrationStart: '20.12.2026 09:00' }), NOW)).toBe(false);
  });

  it('…nor when it is full: that keeps its "Plno"', () => {
    expect(isTermBlocked(term({ full: true }), NOW)).toBe(false);
  });

  it('blocked by "Nemáš zápočet" even while its opening is still ahead', () => {
    expect(
      isTermBlocked(term({ registrationStart: '20.12.2026 09:00', blockReasons: [NO_CREDIT] }), NOW)
    ).toBe(true);
  });

  it('only "not yet open" or only "full" read from IS do not block while still true', () => {
    expect(
      isTermBlocked(term({ registrationStart: '11.12.2026 09:00', blockReasons: [NOT_YET] }), NOW)
    ).toBe(false);
    expect(isTermBlocked(term({ blockReasons: [FULL], full: true }), NOW)).toBe(false);
  });

  it('a remembered "not open yet" past its opening, still with no sign-up, is blocked, not blank', () => {
    expect(isTermBlocked(term({ blockReasons: [NOT_YET] }), new Date(2026, 11, 12))).toBe(true);
  });

  it('a remembered "full" on a term with a free seat and no sign-up is blocked', () => {
    expect(isTermBlocked(term({ blockReasons: [FULL] }), NOW)).toBe(true);
  });

  it('those two are outdated, so the sync asks IS again', () => {
    expect(blockReasonsOutdated(term(), [NOT_YET], new Date(2026, 11, 12))).toBe(true);
    expect(blockReasonsOutdated(term(), [NOT_YET], NOW)).toBe(false);
    expect(blockReasonsOutdated(term(), [FULL], NOW)).toBe(true);
    expect(blockReasonsOutdated(term({ full: true }), [FULL], NOW)).toBe(false);
    expect(blockReasonsOutdated(term(), [NO_CREDIT], NOW)).toBe(false);
  });

  it('in a registered section, "another term" alone is not stamped on the row', () => {
    const t = term({ blockReasons: [OTHER_TERM] });
    expect(termBlockReasons(t, section([t], 'registered'))).toEqual([]);
  });

  it('"another term" with "full" blocks', () => {
    expect(isTermBlocked(term({ blockReasons: [OTHER_TERM, FULL] }), NOW)).toBe(true);
  });
});

describe('sections — "Nelze se přihlásit" and the one shared sentence', () => {
  it('a section whose every term has a reason is blocked', () => {
    const s = section([term({ id: 'a' }), term({ id: 'b', blockReasons: [NO_CREDIT] })]);
    expect(isSectionBlocked(s, NOW)).toBe(true);
  });

  it('one bookable term keeps the section open', () => {
    const s = section([
      term({ id: 'a', blockReasons: [NO_CREDIT] }),
      term({ id: 'b', canRegisterNow: true }),
    ]);
    expect(isSectionBlocked(s, NOW)).toBe(false);
  });

  it('every term with the same reason → one sentence for the section', () => {
    const s = section([
      term({ id: 'a', blockReasons: [NO_CREDIT] }),
      term({ id: 'b', blockReasons: [NO_CREDIT] }),
    ]);
    expect(sharedSectionReasons(s, NOW)?.map((r) => r.kind)).toEqual(['noCredit']);
  });

  it('a reason every term has is said once, even when some terms add another', () => {
    const s = section([
      term({ id: 'a', blockReasons: [NO_CREDIT] }),
      term({ id: 'b', blockReasons: [NO_CREDIT, ATTEMPTS] }),
    ]);
    expect(sharedSectionReasons(s, NOW)?.map((r) => r.kind)).toEqual(['noCredit']);
  });

  it('only what is left after the shared reason stays on the row', () => {
    const s = section([
      term({ id: 'a', blockReasons: [NO_CREDIT] }),
      term({ id: 'b', blockReasons: [NO_CREDIT, ATTEMPTS] }),
    ]);
    const shared = sharedSectionReasons(s, NOW) ?? [];
    expect(reasonsBeyond(termBlockReasons(s.terms[0]!, s), shared)).toEqual([]);
    expect(reasonsBeyond(termBlockReasons(s.terms[1]!, s), shared).map((r) => r.kind)).toEqual([
      'attempts',
    ]);
  });

  it('no reason common to every term → none shared, each row says its own', () => {
    const s = section([
      term({ id: 'a', blockReasons: [NO_CREDIT] }),
      term({ id: 'b', blockReasons: [ATTEMPTS] }),
    ]);
    expect(sharedSectionReasons(s, NOW)).toBeNull();
  });

  it('"not open yet" on different dates is not shared; the common zápočet is', () => {
    const later = NOT_YET.replace('11. 12. 2026 09:00', '18. 12. 2026 09:00');
    const s = section([
      term({ id: 'a', blockReasons: [NO_CREDIT, NOT_YET] }),
      term({ id: 'b', blockReasons: [NO_CREDIT, later] }),
    ]);
    expect(sharedSectionReasons(s, NOW)?.map((r) => r.kind)).toEqual(['noCredit']);
  });

  it('a term whose reason reIS could not read → none shared', () => {
    const s = section([term({ id: 'a', blockReasons: [NO_CREDIT] }), term({ id: 'b' })]);
    expect(sharedSectionReasons(s, NOW)).toBeNull();
  });
});
