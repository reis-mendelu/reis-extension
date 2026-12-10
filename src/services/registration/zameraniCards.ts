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
  /** Every offered subject is in IS, passed or picked (mobility and nothing-offered: true). */
  complete: boolean;
}

export interface ZameraniSummary {
  cards: ZameraniCard[];
  minimum: number;
  /** Chosen and complete: what counts toward the minimum (rule 4). */
  counted: ZameraniCard[];
  missing: number;
}

interface Input {
  zameranis: Zamerani[];
  minimum: number;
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
 * The zaměření cards of Povinně volitelné (mockup P1b, Dominik's rules 3, 4, 6):
 * a zaměření is only a picker for subjects. A card lists what IS offers this
 * semester; a subject in IS or passed counts toward it; a chosen card with a
 * subject unticked no longer counts ("neúplné").
 */
export function zameraniCards(input: Input): ZameraniSummary {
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
      complete: rows.every((r) => r.state !== 'none'),
    };
  });
  const counted = cards.filter((c) => c.chosen && c.complete);
  return {
    cards,
    minimum: input.minimum,
    counted,
    missing: Math.max(0, input.minimum - counted.length),
  };
}

/** What tapping a card adds: only its subjects not yet in IS, passed or picked (rule 3). */
export function toAddOnChoose(card: ZameraniCard): RegSubject[] {
  return card.rows.filter((r) => r.state === 'none').map((r) => r.subject);
}

/**
 * What deselecting a card removes without asking: its waiting picks, unless
 * another chosen card holds the same subject. A subject already in IS stays.
 */
export function toRemoveOnUnchoose(card: ZameraniCard, cards: ZameraniCard[]): string[] {
  const elsewhere = new Set(
    cards
      .filter((c) => c.chosen && c.key !== card.key)
      .flatMap((c) => c.rows.map((r) => r.subject.code))
  );
  return card.rows
    .filter((r) => r.state === 'picked' && !elsewhere.has(r.subject.code))
    .map((r) => r.subject.code);
}

/**
 * The zaměření group counted in zaměření, not subjects (P1a "Zaměření 1 ze 2 ·
 * vyber ještě 1", the bar's "Chybí 1 zaměření"): what the student chooses is a
 * zaměření, and Zahraniční mobilita fills a slot with nothing registered.
 */
export function withZamerani<
  T extends { index: number; unit: string | null; min: number | null; have: number },
>(needs: T[], groupIndex: number | null, summary: ZameraniSummary | null): T[] {
  if (groupIndex === null || !summary || summary.minimum === 0) return needs;
  return needs.map((n) =>
    n.index !== groupIndex
      ? n
      : {
          ...n,
          unit: 'zamerani',
          min: summary.minimum,
          have: summary.counted.length,
          missing: summary.missing,
          tone: summary.missing > 0 ? 'short' : 'ok',
          coveredByCurrent: null,
        }
  );
}
