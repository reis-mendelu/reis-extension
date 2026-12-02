import { useAppStore } from '../store/useAppStore';
import { IndexedDBService, SUPPORTER_UNTIL_KEY } from '../services/storage/IndexedDBService';
import { logError } from '../utils/reportError';
import { badgeEndFromPurchases, isBadgeValid, laterEnd } from '../utils/supportBadge';
import { supportStore } from './purchases';
import type { BuyResult, SupportStore } from './purchases';
import { consume, grant, serially } from './supportGrant';

/**
 * Podpořit reIS: loading the products, buying a badge and restoring it (spec
 * docs/superpowers/specs/2026-12-01-podporit-reis-design.md, step 1).
 *
 * Nothing about a purchase leaves the device: no counter, no "this install
 * paid", no Supabase call. The badge's end is written to IndexedDB only
 * (`SUPPORTER_UNTIL_KEY`, which survives sign-out). Purchase numbers come from
 * App Store Connect and Play Console, never from reIS.
 *
 * Runs in demo mode too: App Review signs in through the demo and must be able
 * to find and buy the products (a 2.1 rejection otherwise).
 */

async function keep(end: string, where: string): Promise<void> {
  useAppStore.getState().setSupporterUntil(end);
  try {
    await IndexedDBService.set('meta', SUPPORTER_UNTIL_KEY, end);
  } catch (e) {
    // Shown for this session anyway: the student paid. On iOS the next start
    // reads it back from the store; on Android it is lost with the process.
    logError(where, e);
  }
}

/** A later end than the one shown, kept; an earlier one changes nothing. */
async function merge(end: string | null, where: string): Promise<void> {
  const current = useAppStore.getState().supporterUntil;
  const next = laterEnd(current, end);
  if (next && next !== current) await keep(next, where);
}

/**
 * What the store holds that the device has not counted yet. iOS: the Apple
 * ID's history, read quietly (an Ask to Buy approved while reIS was away).
 * Android: purchases Play still holds unconsumed (a pending payment approved
 * later, the app killed mid-purchase, a consume that failed) are granted once,
 * then consumed; unconsumed, Play refunds them after three days. Runs at boot
 * and on every resume.
 */
export async function recoverSupportPurchases(given?: SupportStore | null): Promise<void> {
  const store = given === undefined ? await supportStore() : given;
  if (!store) return;
  if (store.restorable) {
    try {
      // Quietly: no sign-in prompt. Also how a reinstalled iPhone gets its badge back.
      await merge(
        badgeEndFromPurchases(await store.history({ sync: false })),
        'Mobile.support.history'
      );
    } catch (e) {
      logError('Mobile.support.history', e);
    }
  }
  let held;
  try {
    held = await store.unfinished();
  } catch (e) {
    logError('Mobile.support.recover', e);
    return;
  }
  for (const p of held) {
    const { saved } = await serially(() => grant(p.purchaseDate, p.token));
    // Never consume what the device could not record: Play's copy is the only one.
    if (saved) await consume(store, p.token);
  }
}

/** At boot, demo included: the kept badge, then the store's products. */
export async function loadSupport(): Promise<void> {
  try {
    const kept = (await IndexedDBService.get('meta', SUPPORTER_UNTIL_KEY)) as string | undefined;
    if (kept)
      useAppStore
        .getState()
        .setSupporterUntil(laterEnd(useAppStore.getState().supporterUntil, kept));
  } catch (e) {
    logError('Mobile.support.load', e);
  }
  const store = await supportStore();
  if (!store) return;
  useAppStore.getState().setSupportProducts(await store.products(), store.restorable);
  await recoverSupportPurchases(store);
}

export type SupportBuyResult =
  | Exclude<BuyResult, { kind: 'bought' }>
  | { kind: 'bought'; end: string }
  /** Paid, but the device could not record it yet: the next start or resume
   *  grants it from Play's copy (Android, an unreadable database). */
  | { kind: 'deferred' };

/** Chip → "Podpořit za 99 Kč" → the store's own confirm. */
export async function buySupport(productId: string): Promise<SupportBuyResult> {
  const store = await supportStore();
  if (!store) return { kind: 'failed' };
  const r = await store.buy(productId);
  if (r.kind !== 'bought') return r;
  const { end, saved } = await serially(() => grant(r.purchaseDate, r.token));
  // Android: Play only acknowledged it (no refund). Consumed once the days are
  // on the device, so the same amount can be bought again.
  if (r.token && saved) await consume(store, r.token);
  return end ? { kind: 'bought', end } : { kind: 'deferred' };
}

export type SupportRestoreResult =
  { kind: 'restored'; end: string } | { kind: 'none' } | { kind: 'failed' };

/** Obnovit nákupy (iOS): the store syncs, and a valid badge comes back. */
export async function restoreSupport(): Promise<SupportRestoreResult> {
  const store = await supportStore();
  if (!store?.restorable) return { kind: 'none' };
  try {
    await merge(
      badgeEndFromPurchases(await store.history({ sync: true })),
      'Mobile.support.restore'
    );
  } catch (e) {
    logError('Mobile.support.restore', e);
    return { kind: 'failed' };
  }
  const end = useAppStore.getState().supporterUntil;
  return end && isBadgeValid(end) ? { kind: 'restored', end } : { kind: 'none' };
}
