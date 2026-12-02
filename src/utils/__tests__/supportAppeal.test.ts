import { describe, expect, it } from 'vitest';
import { answerAppealLog, isExamMonth, nextAppealLog, pragueDay, windowOf } from '../supportAppeal';
import { ctx, fresh, walk } from './supportAppealKit';

/**
 * Podpořit reIS, step 2: when the phone's Novinky shows the appeal (Výzva),
 * the launch row and the expiry notice (Konec odznaku). Spec
 * docs/superpowers/specs/2026-12-01-podporit-reis-design.md. Days are Prague
 * calendar days, injected (supportAppealKit.ts).
 */

describe('the windows', () => {
  it('October–December and March–May are windows; the rest is not', () => {
    expect(windowOf('2026-10-01')).toBe('2026-10');
    expect(windowOf('2026-12-31')).toBe('2026-10');
    expect(windowOf('2027-03-15')).toBe('2027-03');
    expect(windowOf('2027-05-31')).toBe('2027-03');
    for (const d of ['2027-01-10', '2027-02-10', '2027-06-10', '2027-07-10', '2027-09-30'])
      expect(windowOf(d), d).toBeNull();
  });

  it('January and June are the exam period', () => {
    expect(isExamMonth('2027-01-05')).toBe(true);
    expect(isExamMonth('2027-06-30')).toBe(true);
    expect(isExamMonth('2027-02-01')).toBe(false);
  });

  it('a Prague day, not a UTC one', () => {
    expect(pragueDay(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
  });
});

describe('the appeal (Výzva)', () => {
  it('a fresh install sees nothing in its first 7 days, then the October ask on day 8', () => {
    let log = fresh('2026-10-01');
    for (const day of ['2026-10-02', '2026-10-07']) {
      log = nextAppealLog(log, ctx(day, { firstDay: '2026-10-01' }));
      expect(log.open, day).toBeNull();
    }
    log = nextAppealLog(log, ctx('2026-10-08', { firstDay: '2026-10-01' }));
    expect(log.open).toEqual({ kind: 'appeal', id: 'appeal:2026-10:1' });
  });

  it('no record of the first day (the demo, a first boot) asks nothing', () => {
    expect(nextAppealLog(null, ctx('2026-10-08', { firstDay: null })).open).toBeNull();
  });

  it('"Teď ne" ladders it: back after 7 days, then 14, then 14, and at most 4 asks a semester', () => {
    const { asked } = walk(fresh('2026-09-20'), '2026-10-01', '2026-12-31');
    expect(asked).toEqual([
      '2026-10-01 appeal',
      '2026-10-08 appeal',
      '2026-10-22 appeal',
      '2026-11-05 appeal',
    ]);
  });

  it('an unanswered ask stays one row, and the ladder waits for an answer', () => {
    let log = nextAppealLog(fresh('2026-09-20'), ctx('2026-10-01'));
    for (const day of ['2026-10-09', '2026-10-30', '2026-12-20']) {
      log = nextAppealLog(log, ctx(day));
      expect(log.open?.id, day).toBe('appeal:2026-10:1');
    }
    expect(log.asks).toBe(1);
  });

  it('the window closes the row it opened: nothing in January, the next window starts over in March', () => {
    let log = nextAppealLog(fresh('2026-09-20'), ctx('2026-10-01'));
    log = nextAppealLog(log, ctx('2027-01-02'));
    expect(log.open).toBeNull();
    const { asked } = walk(log, '2027-01-01', '2027-08-31');
    expect(asked).toEqual([
      '2027-03-01 appeal',
      '2027-03-08 appeal',
      '2027-03-22 appeal',
      '2027-04-05 appeal',
    ]);
  });

  it('never in January or June, even with an ask due', () => {
    const { asked } = walk(fresh('2027-01-01'), '2027-01-01', '2027-01-31');
    expect(asked).toEqual([]);
    const june = walk(fresh('2027-06-01'), '2027-06-01', '2027-06-30');
    expect(june.asked).toEqual([]);
  });

  it('the first ask of a semester only in October or March', () => {
    // Installed late in October: day 8 is November, so the first ask is March.
    const { asked } = walk(fresh('2026-10-28'), '2026-10-28', '2027-03-02', {
      firstDay: '2026-10-28',
    });
    expect(asked).toEqual(['2027-03-01 appeal']);
  });

  it('never while a badge is valid, and a badge in a window ends its asks: the expiry row only', () => {
    // Still valid at noon on the 20th: the first open after it is the 21st.
    const badgeEnd = '2026-10-20T20:00:00.000Z';
    const { asked } = walk(fresh('2026-09-20'), '2026-10-01', '2027-03-05', { badgeEnd });
    expect(asked).toEqual(['2026-10-21 expiry', '2027-03-01 appeal']);
  });

  it('a student who paid from the first ask gets no more asks that semester', () => {
    let log = nextAppealLog(fresh('2026-09-20'), ctx('2026-10-01'));
    expect(log.open?.kind).toBe('appeal');
    const badgeEnd = '2026-10-31T10:00:00.000Z';
    log = nextAppealLog(log, ctx('2026-10-02', { badgeEnd }));
    const { asked } = walk(log, '2026-10-03', '2026-12-31', { badgeEnd });
    expect(asked).toEqual(['2026-10-31 expiry']);
  });

  it('a valid badge seen on a clock set back does not reset the newer semester', () => {
    let log = nextAppealLog(fresh('2027-02-01'), ctx('2027-03-01'));
    log = answerAppealLog(log, '2027-03-01');
    log = nextAppealLog(log, ctx('2026-10-15', { badgeEnd: '2026-11-01T10:00:00.000Z' }));
    expect(log.window).toBe('2027-03');
    log = nextAppealLog(log, ctx('2027-03-08'));
    expect(log.open?.id).toBe('appeal:2027-03:2');
  });

  it('a clock set back into an older window starts no new first ask', () => {
    let log = nextAppealLog(fresh('2027-02-01'), ctx('2027-03-01'));
    expect(log.open?.id).toBe('appeal:2027-03:1');
    log = nextAppealLog(log, ctx('2026-10-15'));
    expect(log.open).toBeNull();
  });

  it('never without the products (the store is the switch)', () => {
    const log = nextAppealLog(fresh('2026-09-20'), ctx('2026-10-01', { hasProducts: false }));
    expect(log.open).toBeNull();
  });

  it('an open ask closes when a badge is bought, without counting as an answer', () => {
    let log = nextAppealLog(fresh('2026-09-20'), ctx('2026-10-01'));
    log = nextAppealLog(log, ctx('2026-10-02', { badgeEnd: '2026-11-01T10:00:00.000Z' }));
    expect(log.open).toBeNull();
    expect(log.lastAnswer).toBeNull();
  });
});
