/**
 * The rules of sport in registration (design decisions 21–23), pure: derived on
 * every render from the history, the arch and the picks, never stored. So
 * removing the sport that carries the credit moves the credit to the next sport,
 * or leaves it orphaned for the caller to remove.
 *
 * Codes are IS subject codes; `arch` and `picks` hold the codes of the semester
 * being registered (arch in IS's order, picks in the order picked).
 */
import {
  GYM_FEE_CZK,
  SPORT_FEE_CZK,
  csaCreditCode,
  csaSportByCode,
  type CreditCode,
} from '../../data/csaSports';
import type { StudyPlan } from '../../types/studyPlan';

export type Degree = 'bc' | 'nmgr';

/** Free sports for the whole study (csa.mendelu.cz 26317). */
export const FREE_SPORTS: Record<Degree, number> = { bc: 3, nmgr: 2 };
/** Credits for sport per study: KRED and KRED2, one a semester. */
export const MAX_SPORT_CREDITS = 2;

/** What the student has already done, from the study plan reIS syncs. */
export interface SportHistory {
  /** Enrolments in sports that use a free one (Posilovna does not). */
  sportsUsed: number;
  /** Credit subjects passed or enrolled in now. */
  creditsTaken: CreditCode[];
}

export interface SportSemester {
  degree: Degree | null;
  history: SportHistory | null;
  arch: string[];
  picks: string[];
  /** The student chose "Bez kreditu" for this semester. */
  creditOptOut: boolean;
  /** The sport a waiting credit is the companion of (v1's `after`), when it is one. */
  creditAfter?: string | null;
}

/** Bc. from "B-…", NMgr. from "N-…" (as catalogNav does); anything else unknown. */
export function degreeOf(programme: string | null | undefined): Degree | null {
  if (programme?.startsWith('B-')) return 'bc';
  if (programme?.startsWith('N-')) return 'nmgr';
  return null;
}

/**
 * IS lists every sport and credit the student enrolled in inside the plan, in
 * the whole-study elective block. Every block is scanned by code, so the
 * block's title (which differs by language) does not matter. No plan, no
 * history: the caller then shows the rule without a count.
 */
export function sportHistoryFromPlan(plan: StudyPlan | null): SportHistory | null {
  if (!plan) return null;
  const seen = new Set<string>();
  let sportsUsed = 0;
  const creditsTaken: CreditCode[] = [];
  for (const block of plan.blocks) {
    for (const group of block.groups) {
      for (const s of group.subjects) {
        // A row IS prints without a link has no id: '' must not swallow every
        // other unlinked row, so such a row is known by its code instead.
        const key = s.id || `code:${s.code}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const taken = s.isFulfilled || s.isEnrolled;
        const credit = csaCreditCode(s.code);
        if (credit) {
          if (taken && !creditsTaken.includes(credit)) creditsTaken.push(credit);
          continue;
        }
        if (csaSportByCode(s.code)?.fee === 'quota') {
          sportsUsed += Math.max(s.enrollmentCount, taken ? 1 : 0);
        }
      }
    }
  }
  return { sportsUsed, creditsTaken };
}

const carries = (code: string) => csaSportByCode(code)?.carriesCredit === true;
const usesQuota = (code: string) => csaSportByCode(code)?.fee === 'quota';

/** The semester's sports that use a free one, arch first, then picks. */
function quotaSports(s: SportSemester): string[] {
  return [...s.arch, ...s.picks].filter(usesQuota);
}

export function freeSportsLeft(s: SportSemester): number | null {
  if (!s.degree || !s.history) return null;
  return Math.max(0, FREE_SPORTS[s.degree] - s.history.sportsUsed - quotaSports(s).length);
}

export type SportCost =
  | { kind: 'free'; ordinal: number; of: number }
  | { kind: 'paid'; ordinal: number; czk: number }
  | { kind: 'gym'; czk: number }
  | { kind: 'unknown' };

/** What a sport costs: picked, its place in the study; unpicked, as the next one. */
export function sportCost(code: string, s: SportSemester): SportCost {
  if (csaSportByCode(code)?.fee === 'gym') return { kind: 'gym', czk: GYM_FEE_CZK };
  if (!s.degree || !s.history) return { kind: 'unknown' };
  const list = quotaSports(s);
  const at = list.indexOf(code);
  const ordinal = s.history.sportsUsed + (at === -1 ? list.length : at) + 1;
  const of = FREE_SPORTS[s.degree];
  return ordinal <= of
    ? { kind: 'free', ordinal, of }
    : { kind: 'paid', ordinal, czk: SPORT_FEE_CZK };
}

/** The credit the student can still get, KRED before KRED2; null when both are taken or unknown. */
function nextCredit(history: SportHistory | null): CreditCode | null {
  if (!history) return null;
  if (!history.creditsTaken.includes('KRED')) return 'KRED';
  if (!history.creditsTaken.includes('KRED2')) return 'KRED2';
  return null;
}

export interface CreditPlan {
  /** The semester's credit subject, null when there is none to get. */
  credit: CreditCode | null;
  /** The sport it rides with: the first picked, else the first in the arch. */
  carrier: string | null;
  /** Where the credit already is, or null when it would come with the next sport. */
  present: 'arch' | 'pick' | null;
}

export function creditPlan(s: SportSemester): CreditPlan {
  const carrier = s.picks.find(carries) ?? s.arch.find(carries) ?? null;
  const inArch = s.arch.map(csaCreditCode).find(Boolean) ?? null;
  if (inArch) return { credit: inArch, carrier: s.arch.find(carries) ?? carrier, present: 'arch' };
  const inPicks = s.picks.map(csaCreditCode).find(Boolean) ?? null;
  if (inPicks) {
    // The credit stays with the sport it waits behind, wherever that sport sits.
    const lead = s.creditAfter && s.picks.includes(s.creditAfter) ? s.creditAfter : null;
    return { credit: inPicks, carrier: lead ?? carrier, present: 'pick' };
  }
  const credit = s.creditOptOut ? null : nextCredit(s.history);
  return { credit, carrier: credit ? carrier : null, present: null };
}

/** What a sport's row says: "1 kredit", "0 kreditů", Posilovna's "bez kreditu". */
export function sportCreditLabel(
  code: string,
  s: SportSemester
): 'credit' | 'zero' | 'never' | 'unknown' {
  if (!carries(code)) return 'never';
  const p = creditPlan(s);
  if (p.present) return p.carrier === code ? 'credit' : 'zero';
  if (!s.history && !s.creditOptOut) return 'unknown';
  if (!p.credit) return 'zero';
  // A credit is to be had and none is waiting. With no sport yet, the next one
  // brings it. A sport already in the arch without it is 8d's to offer, and a
  // picked sport whose credit did not come along (IS did not find it) has no
  // credit to show: both read 0 kr. rather than promise one.
  return s.arch.some(carries) || s.picks.some(carries) ? 'zero' : 'credit';
}

/** 8d: a sport in the arch with no credit while one is still to be had. */
export function sportWithoutCredit(s: SportSemester): { sport: string; credit: CreditCode } | null {
  if (s.creditOptOut) return null;
  const sport = s.arch.find(carries);
  if (!sport) return null;
  if ([...s.arch, ...s.picks].some((c) => csaCreditCode(c))) return null;
  const credit = nextCredit(s.history);
  return credit ? { sport, credit } : null;
}
