import { describe, expect, it } from 'vitest';
import {
  answerAppealLog,
  isExamMonth,
  nextAppealLog,
  pragueDay,
  windowOf,
  type AppealContext,
  type AppealLog,
} from '../supportAppeal';
import { supportRowShows } from '../supportRowVisible';

/**
 * Podpořit reIS, step 2: when the phone's Novinky shows the appeal (Výzva),
 * the launch row and the expiry notice (Konec odznaku). Spec
 * docs/superpowers/specs/2026-12-01-podporit-reis-design.md. Days are Prague
 * calendar days, injected.
 */

const NOON = (day: string) => Date.parse(`${day}T11:00:00Z`);

/** An install first used on `firstDay`, with the products in, no badge. */
function ctx(today: string, over: Partial<AppealContext> = {}): AppealContext {
  return {
    today,
    now: NOON(today),
    firstDay: '2026-09-01',
    badgeEnd: null,
    hasProducts: true,
    ...over,
  };
}

/** The log a first evaluation on `today` leaves, as on a new install's first day. */
const fresh = (today: string) => nextAppealLog(null, ctx(today, { firstDay: today }));

/** Runs the evaluation day by day, answering every row the day it appears. */
function walk(log: AppealLog, from: string, to: string, over: Partial<AppealContext> = {}) {
  const asked: string[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 864e5) {
    const day = new Date(t).toISOString().slice(0, 10);
    log = nextAppealLog(log, ctx(day, over));
    if (log.open) {
      asked.push(`${day} ${log.open.kind}`);
      log = answerAppealLog(log, day);
    }
  }
  return { log, asked };
}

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

  it('a new install never gets it: its first ask is a window', () => {
    const { asked } = walk(fresh('2026-12-10'), '2026-12-10', '2027-02-28', {
      firstDay: '2026-12-10',
    });
    expect(asked).toEqual([]);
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

  it('only within 14 days of the end: a restore of an old badge says nothing', () => {
    const log = nextAppealLog(fresh('2027-03-01'), ctx('2027-03-01', { badgeEnd }));
    expect(log.open?.kind).not.toBe('expiry');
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

describe('what the row shows at render time', () => {
  const open = { kind: 'appeal', id: 'appeal:2026-10:1' } as const;
  const at = (iso: string) => Date.parse(iso);

  it('shows an open row with the products and no badge', () => {
    expect(
      supportRowShows(open, { now: at('2026-10-02T10:00:00Z'), badgeEnd: null, hasProducts: true })
    ).toBe(true);
  });

  it('hides at once when a badge is bought from Profil, or the products are gone', () => {
    const now = at('2026-10-02T10:00:00Z');
    expect(
      supportRowShows(open, { now, badgeEnd: '2026-11-01T10:00:00Z', hasProducts: true })
    ).toBe(false);
    expect(supportRowShows(open, { now, badgeEnd: null, hasProducts: false })).toBe(false);
  });

  it('an appeal left open on 31 December is gone on 1 January without a restart', () => {
    expect(
      supportRowShows(open, { now: at('2027-01-01T08:00:00Z'), badgeEnd: null, hasProducts: true })
    ).toBe(false);
    const expiry = { kind: 'expiry', id: 'expiry:x' } as const;
    expect(
      supportRowShows(expiry, {
        now: at('2027-01-01T08:00:00Z'),
        badgeEnd: null,
        hasProducts: true,
      })
    ).toBe(true);
  });

  it('never in the demo, even with a row carried over from before it', () => {
    expect(
      supportRowShows(open, {
        now: at('2026-10-02T10:00:00Z'),
        badgeEnd: null,
        hasProducts: true,
        demo: true,
      })
    ).toBe(false);
  });

  it('nothing open, nothing shown', () => {
    expect(supportRowShows(null, { now: Date.now(), badgeEnd: null, hasProducts: true })).toBe(
      false
    );
  });
});
