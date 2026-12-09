import { describe, expect, it } from 'vitest';
import {
  creditPlan,
  sportCreditLabel,
  sportWithoutCredit,
  type SportSemester,
} from '../sportRules';

const sem = (over: Partial<SportSemester> = {}): SportSemester => ({
  degree: 'bc',
  history: { sportsUsed: 0, creditsTaken: [] },
  arch: [],
  picks: [],
  creditOptOut: false,
  ...over,
});

describe('the credit rides with the sport', () => {
  it('the credit stays on the sport it is a companion of, wherever that sport sits', () => {
    const s = sem({ picks: ['PIL', 'PLA', 'KRED'], creditAfter: 'PLA' });
    expect(creditPlan(s).carrier).toBe('PLA');
    expect(sportCreditLabel('PLA', s)).toBe('credit');
    expect(sportCreditLabel('PIL', s)).toBe('zero');
  });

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
