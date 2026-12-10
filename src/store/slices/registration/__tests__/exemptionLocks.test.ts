import { describe, expect, it } from 'vitest';
import { lastReadSeq, nextReadSeq, settleLocks } from '../exemptionLocks';
import { gone, page, taken } from './exemptionFixture';

describe('settling a žádost lock by a read of registrace.pl', () => {
  const lock = { code: 'PLA', at: 5 };

  it('a read begun before IS answered settles nothing, even in the same millisecond', () => {
    expect(settleLocks([lock], page, 5)).toEqual([lock]);
    expect(settleLocks([{ code: 'PLA', at: Infinity }], page, 99)).toEqual([
      { code: 'PLA', at: Infinity },
    ]);
  });

  it('IS still offers it after the answer: the lock goes', () => {
    expect(settleLocks([lock], page, 6)).toEqual([]);
  });

  it('IS lists it: locked for the run, so an older page cannot bring the button back', () => {
    const [l] = settleLocks([lock], taken, 6);
    expect(l).toEqual({ code: 'PLA', at: Infinity, confirmed: true });
    expect(settleLocks([l!], page, 50)).toEqual([l]);
  });

  it('IS says nothing about it (no row): the lock stays', () => {
    expect(settleLocks([lock], gone, 6)).toEqual([lock]);
  });

  it('reads are numbered in the order they began', () => {
    const a = nextReadSeq();
    expect(lastReadSeq()).toBe(a);
    expect(nextReadSeq()).toBe(a + 1);
  });
});
