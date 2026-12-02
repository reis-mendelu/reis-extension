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

/** Sets the badge end exactly (null: no badge) and keeps it on the device. */
/** The end last known to be on the device; `undefined` until a read or write says. */
let onDevice: string | null | undefined;

async function setEnd(end: string | null, where: string): Promise<void> {
  // Skipped only when both the screen and the device already hold it: a write
  // that failed before is tried again by the next read that gives the same end.
  if (end === useAppStore.getState().supporterUntil && end === onDevice) return;
  useAppStore.getState().setSupporterUntil(end);
  try {
    if (end) await IndexedDBService.set('meta', SUPPORTER_UNTIL_KEY, end);
    else await IndexedDBService.delete('meta', SUPPORTER_UNTIL_KEY);
    onDevice = end;
  } catch (e) {
    // What the device holds is unknown now, so the next read writes again.
    onDevice = undefined;
    // Shown for this session anyway; the next read of the history sets it again.
    logError(where, e);
  }
}

/**
 * iOS purchases already counted in this session, by product and purchase date:
 * by a history read, or by the buy itself when no read has shown it yet (the
 * read failed, or the history lags). The buy checks it, so one payment never
 * adds its 30 days twice.
 */
const counted = new Set<string>();
const keyOf = (p: { productIdentifier: string; purchaseDate: string }) =>
  `${p.productIdentifier}@${p.purchaseDate}`;

/** One history read and its update. Call it inside the queue only. */
async function readHistory(store: SupportStore, sync: boolean, where: string): Promise<void> {
  const purchases = await store.history({ sync });
  for (const p of purchases) if (!p.revocationDate) counted.add(keyOf(p));
  await setEnd(badgeEndFromPurchases(purchases), where);
}

/**
 * iOS: the Apple ID's history is the record of every support purchase, so a
 * read that worked sets the badge to exactly what it gives: a refunded
 * purchase takes its days away, and a purchase is never counted twice
 * (the buy and a resume can both see it). A read that fails throws and changes
 * nothing, so a saved badge survives being offline. Read and update are
 * serialised with each other and with the grants.
 */
function adoptHistory(store: SupportStore, sync: boolean, where: string): Promise<void> {
  // The read is inside the queue too: an older read must never land after a
  // newer one and take back days a purchase just added.
  return serially(() => readHistory(store, sync, where));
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
      await adoptHistory(store, false, 'Mobile.support.history');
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
    onDevice = kept ?? null;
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
  if (!r.token && store.restorable) {
    // iOS: the end comes from the history, which now holds this purchase. The
    // read, the check and the fallback are one step in the queue, so a resume
    // that already counted it cannot make the buy add its 30 days again.
    const key = keyOf({ productIdentifier: productId, purchaseDate: r.purchaseDate });
    const end = await serially(async () => {
      try {
        await readHistory(store, false, 'Mobile.support.buy');
      } catch (e) {
        logError('Mobile.support.buy', e);
      }
      if (counted.has(key)) return useAppStore.getState().supporterUntil;
      // No read has shown it (the history failed, or lags): count it here, once.
      counted.add(key);
      return (await grant(r.purchaseDate, undefined)).end;
    });
    return end ? { kind: 'bought', end } : { kind: 'deferred' };
  }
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
    await adoptHistory(store, true, 'Mobile.support.restore');
  } catch (e) {
    logError('Mobile.support.restore', e);
    return { kind: 'failed' };
  }
  const end = useAppStore.getState().supporterUntil;
  return end && isBadgeValid(end) ? { kind: 'restored', end } : { kind: 'none' };
}
