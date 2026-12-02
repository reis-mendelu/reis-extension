import { describe, expect, it } from 'vitest';
import { supportRowShows } from '../supportRowVisible';

/** Podpořit reIS's Novinky row at render time (step 2): the gates a stale log cannot get past. */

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
    const expiry = { kind: 'expiry', id: 'expiry:2026-12-28T10:00:00.000Z' } as const;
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

  it('an expiry notice goes 14 days after the badge ended, even while reIS stays open', () => {
    const expiry = { kind: 'expiry', id: 'expiry:2026-10-01T10:00:00.000Z' } as const;
    const gate = (iso: string) =>
      supportRowShows(expiry, { now: at(iso), badgeEnd: null, hasProducts: true });
    expect(gate('2026-10-14T10:00:00Z')).toBe(true);
    expect(gate('2026-10-15T10:00:01Z')).toBe(false);
  });

  it('an October ask left open does not come back in February', () => {
    const gate = (iso: string) =>
      supportRowShows(open, { now: at(iso), badgeEnd: null, hasProducts: true });
    expect(gate('2026-12-20T10:00:00Z')).toBe(true);
    expect(gate('2027-02-01T10:00:00Z')).toBe(false);
  });

  it('nothing open, nothing shown', () => {
    expect(supportRowShows(null, { now: Date.now(), badgeEnd: null, hasProducts: true })).toBe(
      false
    );
  });
});
