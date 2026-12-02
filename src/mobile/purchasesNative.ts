import { Capacitor } from '@capacitor/core';
import type { BuyResult, SupportProduct, SupportStore } from './purchases';
import { SUPPORT_PRODUCT_IDS } from '../utils/supportBadge';
import { logError } from '../utils/reportError';

/**
 * Podpořit reIS through `@capgo/native-purchases` (StoreKit 2 / Play Billing).
 * Reached only through `supportStore()` in purchases.ts, which imports this
 * file dynamically inside the Capacitor app; the plugin is imported dynamically
 * here too, so neither enters a static graph.
 *
 * iOS: non-renewing subscriptions. Auto-finished by the plugin; they stay in
 * the Apple ID's transaction history, so a reinstall reads the badge back.
 * Android: consumables, acknowledged here and consumed once the badge is saved
 * on the device, so the same amount can be bought again; Play keeps no history the app can read, so the end date lives on the
 * device (mobile/support.ts).
 */

const load = () => import('@capgo/native-purchases');

const codeOf = (e: unknown) => (e as { code?: unknown } | null)?.code;
const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Android says USER_CANCELED; iOS rejects with "User cancelled". */
function isCancel(e: unknown): boolean {
  return codeOf(e) === 'USER_CANCELED' || /user cancel/i.test(messageOf(e));
}

/**
 * Android says PURCHASE_PENDING; iOS rejects with "Transaction pending". Every
 * other Android failure (offline, billing unavailable, already owned) is
 * "Purchase is not purchased" with its own code, and is a failure, not pending.
 */
function isPending(e: unknown): boolean {
  if (codeOf(e) === 'PURCHASE_PENDING') return true;
  return codeOf(e) === undefined && /transaction pending/i.test(messageOf(e));
}

const isOurs = (id: string | null | undefined) =>
  !!id && (SUPPORT_PRODUCT_IDS as readonly string[]).includes(id);

export function nativeSupportStore(): SupportStore {
  const android = Capacitor.getPlatform() === 'android';
  return {
    restorable: !android,

    async products(): Promise<SupportProduct[]> {
      try {
        const { NativePurchases, PURCHASE_TYPE } = await load();
        const { isBillingSupported } = await NativePurchases.isBillingSupported();
        if (!isBillingSupported) return [];
        const { products } = await NativePurchases.getProducts({
          productIdentifiers: [...SUPPORT_PRODUCT_IDS],
          productType: PURCHASE_TYPE.INAPP,
        });
        return products
          .filter((p) => isOurs(p.identifier))
          .map((p) => ({
            id: p.identifier,
            price: p.price,
            priceString: p.priceString,
            currencyCode: p.currencyCode,
          }))
          .sort((a, b) => a.price - b.price);
      } catch (e) {
        // No products is the switch, not a fault: it is what every phone sees
        // until the products exist in the consoles.
        logError('Mobile.purchases.products', e);
        return [];
      }
    },

    async buy(productId): Promise<BuyResult> {
      try {
        const { NativePurchases, PURCHASE_TYPE } = await load();
        const tx = await NativePurchases.purchaseProduct({
          productIdentifier: productId,
          productType: PURCHASE_TYPE.INAPP,
          // Android: acknowledged only (so Play does not refund it). It is
          // consumed by mobile/support.ts once the badge is saved on the device,
          // so a failed save leaves Play's copy for the next start.
          isConsumable: false,
        });
        return {
          kind: 'bought',
          purchaseDate: tx.purchaseDate,
          ...(tx.purchaseToken ? { token: tx.purchaseToken } : {}),
        };
      } catch (e) {
        if (isCancel(e)) return { kind: 'cancelled' };
        if (isPending(e)) return { kind: 'pending' };
        logError('Mobile.purchases.buy', e);
        return { kind: 'failed' };
      }
    },

    async history({ sync }) {
      if (android) return [];
      const { NativePurchases } = await load();
      if (sync) await NativePurchases.restorePurchases();
      const { purchases } = await NativePurchases.getPurchases();
      return purchases.map((p) => ({
        productIdentifier: p.productIdentifier,
        purchaseDate: p.purchaseDate,
        ...(p.revocationDate ? { revocationDate: p.revocationDate } : {}),
      }));
    },

    async unfinished() {
      if (!android) return [];
      const { NativePurchases, PURCHASE_TYPE } = await load();
      const { purchases } = await NativePurchases.getPurchases({
        productType: PURCHASE_TYPE.INAPP,
      });
      // "1" is PURCHASED; a PENDING one ("2") is not paid yet and waits.
      return purchases
        .filter((p) => isOurs(p.productIdentifier) && p.purchaseState === '1' && p.purchaseToken)
        .map((p) => ({
          token: p.purchaseToken!,
          productIdentifier: p.productIdentifier,
          purchaseDate: p.purchaseDate,
        }));
    },

    async finish(token) {
      if (!android) return;
      const { NativePurchases } = await load();
      await NativePurchases.consumePurchase({ purchaseToken: token });
    },
  };
}
