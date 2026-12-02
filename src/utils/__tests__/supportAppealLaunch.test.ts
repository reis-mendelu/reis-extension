import { describe, expect, it } from 'vitest';
import { answerAppealLog, nextAppealLog } from '../supportAppeal';
import { ctx, fresh, walk } from './supportAppealKit';

/**
 * Podpořit reIS, step 2: when the phone's Novinky shows the appeal (Výzva),
 * the launch row and the expiry notice (Konec odznaku). Spec
 * docs/superpowers/specs/2026-12-01-podporit-reis-design.md. Days are Prague
 * calendar days, injected (supportAppealKit.ts).
 */

describe('the launch row', () => {
  it('an install from before this release gets it once, even in December', () => {
    let log = nextAppealLog(null, ctx('2026-12-10', { firstDay: '2026-11-01' }));
    expect(log.open).toEqual({ kind: 'launch', id: 'launch' });
    log = answerAppealLog(log, '2026-12-10');
    const { asked } = walk(log, '2026-12-11', '2027-02-28', { firstDay: '2026-11-01' });
    expect(asked).toEqual([]);
  });

  it('after "Teď ne" on it, the next ask is the March window', () => {
    let log = nextAppealLog(null, ctx('2026-12-10', { firstDay: '2026-11-01' }));
    log = answerAppealLog(log, '2026-12-10');
    const { asked } = walk(log, '2026-12-11', '2027-03-31', { firstDay: '2026-11-01' });
    expect(asked[0]).toBe('2027-03-01 appeal');
  });

  it('a launch row still open when March comes is replaced by the March ask', () => {
    const log = nextAppealLog(null, ctx('2027-02-20', { firstDay: '2026-11-01' }));
    expect(log.open?.kind).toBe('launch');
    const march = nextAppealLog(log, ctx('2027-03-01', { firstDay: '2026-11-01' }));
    expect(march.open).toEqual({ kind: 'appeal', id: 'appeal:2027-03:1' });
  });

  it('a device that had a badge, however long ago, never gets it', () => {
    const log = nextAppealLog(
      null,
      ctx('2026-12-10', { firstDay: '2026-11-01', badgeEnd: '2026-01-01T10:00:00.000Z' })
    );
    expect(log.open).toBeNull();
  });

  it('an open launch row closes when the badge history of an old purchase arrives', () => {
    let log = nextAppealLog(null, ctx('2026-12-10', { firstDay: '2026-11-01' }));
    expect(log.open?.kind).toBe('launch');
    log = nextAppealLog(
      log,
      ctx('2026-12-11', { firstDay: '2026-11-01', badgeEnd: '2026-01-01T10:00:00.000Z' })
    );
    expect(log.open).toBeNull();
  });

  it('a new install never gets it: its first ask is a window', () => {
    const { asked } = walk(fresh('2026-12-10'), '2026-12-10', '2027-03-31', {
      firstDay: '2026-12-10',
    });
    expect(asked[0]).toBe('2027-03-01 appeal');
  });

  it('not in the exam period: an update in January shows it in February', () => {
    const { asked } = walk(
      nextAppealLog(null, ctx('2027-01-05', { firstDay: '2026-11-01' })),
      '2027-01-05',
      '2027-02-03',
      { firstDay: '2026-11-01' }
    );
    expect(asked).toEqual(['2027-02-01 launch']);
  });

  it('an update inside a window gets the window ask, never the launch row too', () => {
    const { asked } = walk(
      nextAppealLog(null, ctx('2026-10-05', { firstDay: '2026-09-01' })),
      '2026-10-05',
      '2027-02-28',
      { firstDay: '2026-09-01' }
    );
    expect(asked.every((a) => a.endsWith('appeal'))).toBe(true);
    expect(asked[0]).toBe('2026-10-05 appeal');
  });

  it('answered just before a window, the window waits 7 days', () => {
    let log = nextAppealLog(null, ctx('2027-02-27', { firstDay: '2026-11-01' }));
    log = answerAppealLog(log, '2027-02-27');
    const { asked } = walk(log, '2027-02-28', '2027-03-10', { firstDay: '2026-11-01' });
    expect(asked[0]).toBe('2027-03-06 appeal');
  });
});

describe('the expiry row (Konec odznaku)', () => {
  const badgeEnd = '2026-12-01T10:00:00.000Z';

  it('the first open after the badge ends shows it, once per purchase', () => {
    let log = fresh('2026-11-01');
    log = nextAppealLog(log, ctx('2026-11-20', { badgeEnd }));
    expect(log.open).toBeNull();
    log = nextAppealLog(log, ctx('2026-12-02', { badgeEnd }));
    expect(log.open).toEqual({ kind: 'expiry', id: `expiry:${badgeEnd}` });
    log = answerAppealLog(log, '2026-12-02');
    log = nextAppealLog(log, ctx('2026-12-03', { badgeEnd }));
    expect(log.open).toBeNull();
  });

  it('a new purchase that ends again brings it once more', () => {
    let log = nextAppealLog(fresh('2026-11-01'), ctx('2026-12-02', { badgeEnd }));
    log = answerAppealLog(log, '2026-12-02');
    const later = '2027-02-10T10:00:00.000Z';
    log = nextAppealLog(log, ctx('2027-02-11', { badgeEnd: later }));
    expect(log.open?.id).toBe(`expiry:${later}`);
  });

  it('waits for the products: offline at the first open, it shows at the next one with them', () => {
    let log = nextAppealLog(
      fresh('2026-11-01'),
      ctx('2026-12-02', { badgeEnd, hasProducts: false })
    );
    expect(log.open).toBeNull();
    expect(log.expiryFor).toBeNull();
    log = nextAppealLog(log, ctx('2026-12-03', { badgeEnd }));
    expect(log.open?.kind).toBe('expiry');
  });

  it('only within 14 days of the end: a restore of an old badge brings no expiry row', () => {
    const log = nextAppealLog(fresh('2027-03-01'), ctx('2027-03-01', { badgeEnd }));
    expect(log.open).toEqual({ kind: 'appeal', id: 'appeal:2027-03:1' });
  });

  it('an unanswered one goes 14 days after the end', () => {
    let log = nextAppealLog(fresh('2026-11-01'), ctx('2026-12-02', { badgeEnd }));
    log = nextAppealLog(log, ctx('2026-12-14', { badgeEnd }));
    expect(log.open?.kind).toBe('expiry');
    log = nextAppealLog(log, ctx('2026-12-16', { badgeEnd }));
    expect(log.open).toBeNull();
  });

  it('shows in the exam period too, and the appeal waits while it is up and 7 days after', () => {
    const end = '2027-01-04T10:00:00.000Z';
    let log = nextAppealLog(fresh('2026-11-01'), ctx('2027-01-05', { badgeEnd: end }));
    expect(log.open?.kind).toBe('expiry');
    // Inside a window: the expiry row is the one row, then a 7-day rest.
    const oct = '2027-09-30T10:00:00.000Z';
    log = answerAppealLog(log, '2027-01-05');
    log = nextAppealLog(log, ctx('2027-10-01', { badgeEnd: oct }));
    expect(log.open?.kind).toBe('expiry');
    const { asked } = walk(answerAppealLog(log, '2027-10-01'), '2027-10-02', '2027-10-10', {
      badgeEnd: oct,
    });
    expect(asked).toEqual(['2027-10-08 appeal']);
  });
});
