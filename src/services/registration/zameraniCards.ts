import type { RegSubject } from '../../api/registration/types';
import type { StudyPlan, Zamerani } from '../../types/studyPlan';
import { normalizeZameraniName } from '../../components/SubjectsPanel/utils';
import { isExchange } from './subPlan';

export type RowState = 'inIs' | 'passed' | 'picked' | 'none';

export interface ZameraniRow {
  subject: RegSubject;
  state: RowState;
}

export interface ZameraniCard {
  /** Normalised name, the key `useZameraniPicks` stores. */
  key: string;
  name: string;
  /** Zahraniční mobilita: its subjects are all recognised-exchange placeholders (rule 6). */
  mobility: boolean;
  chosen: boolean;
  /** Its subjects offered this semester; nothing else is registered now (rule 3). */
  rows: ZameraniRow[];
  credits: number;
  /** Its subjects of later semesters, for one grey line; null when none. */
  later: { semesters: number[]; names: string[] } | null;
}

interface Input {
  zameranis: Zamerani[];
  /** Subjects IS offers this semester (the plan groups of registrace.pl). */
  offered: RegSubject[];
  arch: Set<string>;
  picks: Set<string>;
  chosen: Set<string>;
  studyPlan: StudyPlan | null;
  /** The semester being registered. */
  semester: number | null;
}

/** code → semester number, from the study plan's semester blocks ("5. semestr …"). */
function semesters(plan: StudyPlan | null): Map<string, number> {
  const out = new Map<string, number>();
  for (const b of plan?.blocks ?? []) {
    const n = b.isWholePlanPool ? NaN : Number.parseInt(b.title, 10);
    if (!Number.isFinite(n)) continue;
    for (const g of b.groups) for (const s of g.subjects) if (!out.has(s.code)) out.set(s.code, n);
  }
  return out;
}

function passedCodes(plan: StudyPlan | null): Set<string> {
  const out = new Set<string>();
  for (const b of plan?.blocks ?? [])
    for (const g of b.groups) for (const s of g.subjects) if (s.isFulfilled) out.add(s.code);
  return out;
}

/**
 * The zaměření cards of Povinně volitelné (mockup P1b, rules 3 and 6): a
 * zaměření is only a way to find subjects. A card lists what IS offers this
 * semester and the state of each. reIS counts no zaměření: IS asks for
 * subjects of the group, and its own "chybí N" is the group's requirement
 * (requirements.ts). Choosing a card adds nothing (Dominik 2026-12-10).
 */
export function zameraniCards(input: Input): ZameraniCard[] {
  const offeredBy = new Map(input.offered.map((s) => [s.code, s]));
  const semOf = semesters(input.studyPlan);
  const passed = passedCodes(input.studyPlan);
  const stateOf = (code: string): RowState =>
    input.arch.has(code)
      ? 'inIs'
      : passed.has(code)
        ? 'passed'
        : input.picks.has(code)
          ? 'picked'
          : 'none';

  const cards = input.zameranis.map((z): ZameraniCard => {
    const key = normalizeZameraniName(z.name);
    const mobility = z.subjects.length > 0 && z.subjects.every((s) => isExchange(s));
    const rows = mobility
      ? []
      : z.subjects.flatMap((ref) => {
          const subject = offeredBy.get(ref.code);
          return subject ? [{ subject, state: stateOf(ref.code) }] : [];
        });
    const laterRefs = mobility
      ? []
      : z.subjects.filter((ref) => {
          if (offeredBy.has(ref.code) || passed.has(ref.code) || input.arch.has(ref.code))
            return false;
          const sem = semOf.get(ref.code);
          return sem === undefined || input.semester === null || sem > input.semester;
        });
    const laterSems = [
      ...new Set(laterRefs.map((r) => semOf.get(r.code)).filter((n) => n !== undefined)),
    ].sort((a, b) => a - b);
    return {
      key,
      name: z.name.replace(/^Zaměření:\s*/i, ''),
      mobility,
      chosen: input.chosen.has(key),
      rows,
      credits: rows.reduce((n, r) => n + r.subject.credits, 0),
      later: laterRefs.length
        ? { semesters: laterSems, names: laterRefs.map((r) => r.name) }
        : null,
    };
  });
  return cards;
}

/** What its "Přidat zbývající N" adds: only its subjects not yet in IS, passed or picked. */
export function remainingOf(card: ZameraniCard): RegSubject[] {
  return card.rows.filter((r) => r.state === 'none').map((r) => r.subject);
}
