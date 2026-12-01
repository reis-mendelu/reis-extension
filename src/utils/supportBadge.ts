/**
 * Podpořit reIS: the rules for the supporter badge's dates (spec
 * docs/superpowers/specs/2026-12-01-podporit-reis-design.md). Pure, so the
 * phone's purchase code (src/mobile/support.ts) and its tests share one answer.
 *
 * A support purchase buys BADGE_DAYS of the badge. A purchase while the badge
 * is valid adds the days to its current end, not to today, so two purchases
 * never overlap and waste days. The end is an instant (ISO string), kept on the
 * device only; nothing about a purchase ever leaves it.
 */

export const BADGE_DAYS = 30;

/**
 * The store products, one per amount: 49, 99 and 249 Kč. The same ids in App
 * Store Connect (non-renewing subscriptions) and Play Console (consumables),
 * and in ios/App/App/Support.storekit. Their prices live in the stores.
 */
export const SUPPORT_PRODUCT_IDS = [
  'cz.reis.app.support.49',
  'cz.reis.app.support.99',
  'cz.reis.app.support.249',
] as const;

/** The amount the sheet selects first (Dominik, 2026-12-02). */
export const PRESELECTED_PRODUCT_ID = 'cz.reis.app.support.99';

const DAY_MS = 24 * 60 * 60 * 1000;

function ms(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
}

/** The new end after a purchase made at `purchaseDate` (falls back to `now`). */
export function extendBadge(
  currentEnd: string | null,
  purchaseDate: string,
  now: number = Date.now()
): string {
  const bought = ms(purchaseDate) ?? now;
  const end = ms(currentEnd);
  const from = end !== null && end > bought ? end : bought;
  return new Date(from + BADGE_DAYS * DAY_MS).toISOString();
}

export interface SupportPurchaseRecord {
  productIdentifier: string;
  purchaseDate: string;
  revocationDate?: string;
}

/**
 * The end the store's own history gives (iOS: every transaction of this Apple
 * ID, which is how a reinstall gets its badge back). Refunded purchases and
 * other products are left out.
 */
export function badgeEndFromPurchases(purchases: SupportPurchaseRecord[]): string | null {
  const ours = new Set<string>(SUPPORT_PRODUCT_IDS);
  const dates = purchases
    .filter((p) => ours.has(p.productIdentifier) && !p.revocationDate)
    .map((p) => ms(p.purchaseDate))
    .filter((t): t is number => t !== null)
    .sort((a, b) => a - b);
  let end: string | null = null;
  for (const t of dates) end = extendBadge(end, new Date(t).toISOString());
  return end;
}

export function isBadgeValid(end: string | null, now: number = Date.now()): boolean {
  const t = ms(end);
  return t !== null && t > now;
}

/** The later of two ends; either may be missing. */
export function laterEnd(a: string | null, b: string | null): string | null {
  const ta = ms(a);
  const tb = ms(b);
  if (ta === null) return tb === null ? null : b;
  if (tb === null) return a;
  return tb > ta ? b : a;
}

/** "1. 1." in Czech, "1 Jan" in English, as the Prague calendar day. */
export function formatBadgeDate(end: string, language: string): string {
  const d = new Date(end);
  if (language === 'cz') {
    const parts = new Intl.DateTimeFormat('cs-CZ', {
      timeZone: 'Europe/Prague',
      day: 'numeric',
      month: 'numeric',
    }).formatToParts(d);
    const day = parts.find((p) => p.type === 'day')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    return `${day}. ${month}.`;
  }
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Prague',
    day: 'numeric',
    month: 'short',
  }).format(d);
}
