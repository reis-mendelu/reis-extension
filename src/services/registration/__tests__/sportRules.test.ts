import { describe, expect, it } from 'vitest';
import type { StudyPlan, SubjectStatus } from '../../../types/studyPlan';
import {
  creditPlan,
  degreeOf,
  freeSportsLeft,
  sportCost,
  sportCreditLabel,
  sportHistoryFromPlan,
  sportWithoutCredit,
  type SportSemester,
} from '../sportRules';

function subject(code: string, over: Partial<SubjectStatus> = {}): SubjectStatus {
  return {
    id: `id-${code}`,
    code,
    name: code,
    credits: 0,
    type: 'zak',
    isEnrolled: false,
    isFulfilled: true,
    enrollmentCount: 1,
    rawStatusText: 'SPLNĚNO',
    ...over,
  };
}

/** The shape of the synced plan: sports sit in the whole-study elective block. */
function plan(
  subjects: SubjectStatus[],
  blockTitle = 'Volitelné předměty za celé období'
): StudyPlan {
  return {
    title: 'B-OI prez',
    isFulfilled: false,
    creditsAcquired: 59,
    creditsRequired: 180,
    blocks: [
      {
        title: '1. semestr ZS 2025/2026 - PEF',
        groups: [{ name: 'Povinné', statusDescription: '', subjects: [subject('EBC-ALG')] }],
      },
      {
        title: blockTitle,
        isWholePlanPool: true,
        groups: [{ name: 'Skupina předmětů volitelných', statusDescription: '', subjects }],
      },
    ],
  };
}

const sem = (over: Partial<SportSemester> = {}): SportSemester => ({
  degree: 'bc',
  history: { sportsUsed: 0, creditsTaken: [] },
  arch: [],
  picks: [],
  creditOptOut: false,
  ...over,
});

describe('degreeOf', () => {
  it('reads Bc. and NMgr. from the programme code, and nothing else', () => {
    expect(degreeOf('B-OI')).toBe('bc');
    expect(degreeOf('N-OI')).toBe('nmgr');
    expect(degreeOf('D-XYZ')).toBeNull();
    expect(degreeOf(null)).toBeNull();
  });
});

describe('sportHistoryFromPlan', () => {
  it('has no history without a plan, so no number is ever guessed', () => {
    expect(sportHistoryFromPlan(null)).toBeNull();
  });

  it('counts the sports and credits wherever they sit in the plan, in either language', () => {
    const h = sportHistoryFromPlan(
      plan(
        [
          subject('BĚH'),
          subject('PLA'),
          subject('KRED', { credits: 1 }),
          subject('KRED2', { credits: 1 }),
          subject('EXC-KTMA'),
        ],
        'Optional courses for the whole period of the given study'
      )
    );
    expect(h).toEqual({ sportsUsed: 2, creditsTaken: ['KRED', 'KRED2'] });
  });

  it('matches a code in another Unicode form', () => {
    expect(sportHistoryFromPlan(plan([subject('BĚH'.normalize('NFD'))]))?.sportsUsed).toBe(1);
  });

  it('counts a sport taken twice twice, and a current enrolment as taken', () => {
    const h = sportHistoryFromPlan(
      plan([
        subject('VOL1', { enrollmentCount: 2 }),
        subject('PIL', { isEnrolled: true, isFulfilled: false, enrollmentCount: 1 }),
        subject('KRED', { isEnrolled: true, isFulfilled: false }),
      ])
    );
    expect(h).toEqual({ sportsUsed: 3, creditsTaken: ['KRED'] });
  });

  it('never counts Posilovna as a free sport', () => {
    expect(sportHistoryFromPlan(plan([subject('POS')]))?.sportsUsed).toBe(0);
  });

  it('offers a failed credit again', () => {
    const h = sportHistoryFromPlan(
      plan([subject('KRED', { isFulfilled: false, isEnrolled: false, enrollmentCount: 1 })])
    );
    expect(h?.creditsTaken).toEqual([]);
  });

  it('has a known, empty history for a first-year who never did a sport', () => {
    expect(sportHistoryFromPlan(plan([subject('EXC-KTMA')]))).toEqual({
      sportsUsed: 0,
      creditsTaken: [],
    });
  });
});

describe('free sports and cost', () => {
  it('Bc. gets 3, NMgr. 2', () => {
    expect(freeSportsLeft(sem())).toBe(3);
    expect(freeSportsLeft(sem({ degree: 'nmgr' }))).toBe(2);
  });

  it('counts the history, the arch and the picks', () => {
    const s = sem({ history: { sportsUsed: 2, creditsTaken: [] } });
    expect(freeSportsLeft(s)).toBe(1);
    expect(freeSportsLeft({ ...s, picks: ['PLA'] })).toBe(0);
    expect(freeSportsLeft({ ...s, arch: ['VOL1'], picks: ['PLA'] })).toBe(0);
  });

  it('is unknown, not a number, without the history or the degree', () => {
    expect(freeSportsLeft(sem({ history: null }))).toBeNull();
    expect(freeSportsLeft(sem({ degree: null }))).toBeNull();
    expect(sportCost('PLA', sem({ history: null }))).toEqual({ kind: 'unknown' });
  });

  it('a 4th sport in the study costs 540 Kč a semester', () => {
    const s = sem({ history: { sportsUsed: 3, creditsTaken: ['KRED'] }, picks: ['VOL1'] });
    expect(sportCost('VOL1', s)).toEqual({ kind: 'paid', ordinal: 4, czk: 540 });
    expect(sportCost('PLA', sem({ picks: ['PLA'] }))).toEqual({ kind: 'free', ordinal: 1, of: 3 });
    // An unpicked sport is priced as the next one.
    expect(sportCost('PIL', sem({ picks: ['PLA'] }))).toEqual({ kind: 'free', ordinal: 2, of: 3 });
  });

  it('Posilovna always costs 1 200 Kč and does not use a free sport', () => {
    expect(sportCost('POS', sem())).toEqual({ kind: 'gym', czk: 1200 });
    expect(freeSportsLeft(sem({ picks: ['POS'] }))).toBe(3);
  });
});

describe('the credit rides with the sport', () => {
  it('the first sport brings KRED; the others read 0 kr.', () => {
    const s = sem({ picks: ['PLA', 'KRED'] });
    expect(creditPlan(s)).toEqual({ credit: 'KRED', carrier: 'PLA', present: 'pick' });
    expect(sportCreditLabel('PLA', s)).toBe('credit');
    expect(sportCreditLabel('PIL', s)).toBe('zero');
  });

  it('before any pick every sport would bring the credit', () => {
    expect(creditPlan(sem())).toEqual({ credit: 'KRED', carrier: null, present: null });
    expect(sportCreditLabel('PIL', sem())).toBe('credit');
  });

  it('KRED done, or enrolled now: the next credit is KRED2', () => {
    const s = sem({ history: { sportsUsed: 1, creditsTaken: ['KRED'] }, picks: ['VOL1'] });
    expect(creditPlan(s).credit).toBe('KRED2');
  });

  it('after both credits every sport reads 0 kr.', () => {
    const s = sem({ history: { sportsUsed: 2, creditsTaken: ['KRED', 'KRED2'] } });
    expect(creditPlan(s).credit).toBeNull();
    expect(sportCreditLabel('PLA', s)).toBe('zero');
  });

  it('Posilovna never carries it: picked first, the next sport gets the credit', () => {
    const s = sem({ picks: ['POS', 'PLA'] });
    expect(creditPlan(s).carrier).toBe('PLA');
    expect(sportCreditLabel('POS', s)).toBe('never');
  });

  it('a credit already in the arch for the semester leaves every pick at 0 kr.', () => {
    const s = sem({ arch: ['STRD', 'KRED'], picks: ['PLA'] });
    expect(creditPlan(s)).toEqual({ credit: 'KRED', carrier: 'STRD', present: 'arch' });
    expect(sportCreditLabel('PLA', s)).toBe('zero');
  });

  it('"Bez kreditu" leaves the semester without one', () => {
    const s = sem({ picks: ['PLA'], creditOptOut: true });
    expect(creditPlan(s).credit).toBeNull();
    expect(sportCreditLabel('PLA', s)).toBe('zero');
  });

  it('unknown history: the credit is unknown, never assumed', () => {
    const s = sem({ history: null, picks: ['PLA'] });
    expect(creditPlan(s).credit).toBeNull();
    expect(sportCreditLabel('PLA', s)).toBe('unknown');
  });

  it('a sport already in the arch without its credit: 8d offers it, picks read 0 kr.', () => {
    const s = sem({ arch: ['STRD'] });
    expect(sportCreditLabel('STRD', s)).toBe('zero');
    expect(sportCreditLabel('PIL', s)).toBe('zero');
    expect(sportCreditLabel('PIL', sem({ arch: ['STRD'], picks: ['PIL'] }))).toBe('zero');
  });

  it('a picked sport whose credit is not waiting reads 0 kr., not "1 kredit"', () => {
    const s = sem({ picks: ['PLA'] });
    expect(sportCreditLabel('PLA', s)).toBe('zero');
    expect(sportCreditLabel('PIL', s)).toBe('zero');
  });

  it('removing the carrying sport moves the credit to the next one', () => {
    expect(creditPlan(sem({ picks: ['KRED', 'PIL'] })).carrier).toBe('PIL');
  });
});

describe('a sport without its credit (8d)', () => {
  it('warns about a sport in the arch with no credit while one is available', () => {
    expect(sportWithoutCredit(sem({ arch: ['STRD'] }))).toEqual({ sport: 'STRD', credit: 'KRED' });
  });

  it('is quiet once the credit is in the arch or waiting', () => {
    expect(sportWithoutCredit(sem({ arch: ['STRD', 'KRED'] }))).toBeNull();
    expect(sportWithoutCredit(sem({ arch: ['STRD'], picks: ['KRED'] }))).toBeNull();
  });

  it('is quiet after "Bez kreditu", after both credits, for Posilovna and without history', () => {
    expect(sportWithoutCredit(sem({ arch: ['STRD'], creditOptOut: true }))).toBeNull();
    const done = { sportsUsed: 2, creditsTaken: ['KRED', 'KRED2'] as const };
    expect(
      sportWithoutCredit(
        sem({ arch: ['STRD'], history: { ...done, creditsTaken: [...done.creditsTaken] } })
      )
    ).toBeNull();
    expect(sportWithoutCredit(sem({ arch: ['POS'] }))).toBeNull();
    expect(sportWithoutCredit(sem({ arch: ['STRD'], history: null }))).toBeNull();
  });
});
