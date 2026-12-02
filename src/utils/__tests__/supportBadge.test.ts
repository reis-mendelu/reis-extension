import { describe, expect, it } from 'vitest';
import {
  BADGE_DAYS,
  SUPPORT_PRODUCT_IDS,
  badgeEndFromPurchases,
  extendBadge,
  formatBadgeDate,
  isBadgeValid,
  laterEnd,
} from '../supportBadge';

const DAY = 24 * 60 * 60 * 1000;
const at = (iso: string) => new Date(iso).getTime();

describe('the supporter badge', () => {
  it('lasts 30 days', () => {
    expect(BADGE_DAYS).toBe(30);
  });

  it('three products, one per amount', () => {
    expect(SUPPORT_PRODUCT_IDS).toEqual([
      'cz.reis.app.support.49',
      'cz.reis.app.support.99',
      'cz.reis.app.support.249',
    ]);
  });

  it('a first purchase runs 30 days from the purchase', () => {
    const end = extendBadge(null, '2026-12-02T10:00:00Z');
    expect(at(end)).toBe(at('2026-12-02T10:00:00Z') + 30 * DAY);
  });

  it('a purchase while the badge is valid adds 30 days to its end, not to today', () => {
    const end = extendBadge('2026-12-20T10:00:00Z', '2026-12-02T10:00:00Z');
    expect(at(end)).toBe(at('2026-12-20T10:00:00Z') + 30 * DAY);
  });

  it('a purchase after the badge ended starts again from the purchase', () => {
    const end = extendBadge('2026-11-01T10:00:00Z', '2026-12-02T10:00:00Z');
    expect(at(end)).toBe(at('2026-12-02T10:00:00Z') + 30 * DAY);
  });

  it('an unreadable purchase date counts from now', () => {
    const now = at('2026-12-02T10:00:00Z');
    expect(at(extendBadge(null, 'not a date', now))).toBe(now + 30 * DAY);
  });

  it('folds the store history in date order, ignoring other products and refunds', () => {
    const end = badgeEndFromPurchases([
      { productIdentifier: 'cz.reis.app.support.99', purchaseDate: '2026-12-10T00:00:00Z' },
      { productIdentifier: 'cz.reis.app.support.49', purchaseDate: '2026-12-01T00:00:00Z' },
      { productIdentifier: 'something.else', purchaseDate: '2026-12-05T00:00:00Z' },
      {
        productIdentifier: 'cz.reis.app.support.249',
        purchaseDate: '2026-12-11T00:00:00Z',
        revocationDate: '2026-12-12T00:00:00Z',
      },
    ]);
    // 1 Dec + 30 = 31 Dec; the 10 Dec purchase stacks onto it: 30 Jan.
    expect(end).toBe(new Date(at('2026-12-01T00:00:00Z') + 60 * DAY).toISOString());
  });

  it('no purchases, no badge', () => {
    expect(badgeEndFromPurchases([])).toBeNull();
  });

  it('is valid until its end', () => {
    expect(isBadgeValid('2026-12-31T00:00:00Z', at('2026-12-30T23:59:59Z'))).toBe(true);
    expect(isBadgeValid('2026-12-31T00:00:00Z', at('2026-12-31T00:00:00Z'))).toBe(false);
    expect(isBadgeValid(null)).toBe(false);
    expect(isBadgeValid('garbage')).toBe(false);
  });

  it('keeps the later of two ends', () => {
    expect(laterEnd(null, null)).toBeNull();
    expect(laterEnd('2026-12-01T00:00:00Z', null)).toBe('2026-12-01T00:00:00Z');
    expect(laterEnd('2026-12-01T00:00:00Z', '2027-01-01T00:00:00Z')).toBe('2027-01-01T00:00:00Z');
  });

  it('shows the end as a Prague day, "1. 1." in Czech', () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Prague.
    expect(formatBadgeDate('2026-12-31T23:30:00Z', 'cz')).toBe('1. 1.');
    expect(formatBadgeDate('2026-12-31T23:30:00Z', 'en')).toBe('1 Jan');
  });
});
