import { getPlatform } from '../platform';
import type { SupportPurchaseRecord } from '../utils/supportBadge';
import { devStubStore } from './purchasesDevStub';

/**
 * The store behind Podpořit reIS: App Store on iPhone/iPad, Google Play on
 * Android. Phones only (Dominik 2026-12-01: cut the extension for now).
 *
 * The store is the switch: outside the Capacitor app there is no store at all,
 * and inside it a store that returns no products (before the products exist in
 * App Store Connect and Play Console) shows nothing either. Guard:
 * src/test/guards/supportIsDormant.test.tsx.
 *
 * Injectable, so tests and the dev webapp (`?support=stub`, DEV only) can stand
 * in for a store the browser does not have.
 */

export interface SupportProduct {
  id: string;
  /** The amount in `currencyCode`, as the store reports it. */
  price: number;
  /** The store's own price text, for when `price` cannot be formatted. */
  priceString: string;
  currencyCode: string;
}

export type BuyResult =
  /** `token`: Play's purchase token (Android), so a grant is never repeated. */
  | { kind: 'bought'; purchaseDate: string; token?: string }
  /** The student closed the store's sheet. Nothing to say. */
  | { kind: 'cancelled' }
  /** Ask to Buy, a slow card: the store will finish it later, or never. */
  | { kind: 'pending' }
  | { kind: 'failed' };

export interface SupportStore {
  /** Whether the store keeps a history the app can read back (iOS). Android
   *  consumables are gone once consumed, so the end date lives on the device. */
  readonly restorable: boolean;
  /** The support products the store sells, cheapest first; [] for none. */
  products(): Promise<SupportProduct[]>;
  buy(productId: string): Promise<BuyResult>;
  /** The support purchases the store remembers. `sync` asks the store to
   *  refresh first (Obnovit nákupy), which may ask for the Apple ID password. */
  history(opts: { sync: boolean }): Promise<SupportPurchaseRecord[]>;
  /**
   * Android: paid support purchases Play still holds unconsumed, e.g. a
   * pending payment approved later, the app killed before the purchase call
   * answered, or a consume that failed. Play refunds them after three days
   * unless they are consumed. [] on iOS, where StoreKit finishes them.
   */
  unfinished(): Promise<UnfinishedSupportPurchase[]>;
  /** Android: consume a purchase so the same amount can be bought again. */
  finish(token: string): Promise<void>;
}

export interface UnfinishedSupportPurchase {
  token: string;
  productIdentifier: string;
  purchaseDate: string;
}

let injected: SupportStore | null = null;

/** For tests: a store to use instead of the platform's. `null` restores it. */
export function setSupportStore(store: SupportStore | null): void {
  injected = store;
}

function isNativeApp(): boolean {
  try {
    return getPlatform().kind === 'capacitor';
  } catch {
    // No platform installed (a test, a bare page): not the app.
    return false;
  }
}

/**
 * The store for this host, or null where there is none. The native half is
 * imported dynamically, and only inside the Capacitor app, so the plugin never
 * enters the extension's or the web build's static graph.
 */
export async function supportStore(): Promise<SupportStore | null> {
  if (injected) return injected;
  const stub = devStubStore();
  if (stub) return stub;
  if (!isNativeApp()) return null;
  const { nativeSupportStore } = await import('./purchasesNative');
  return nativeSupportStore();
}
