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
 * Android: consumables, consumed right away so the same amount can be bought
 * again; Play keeps no history the app can read, so the end date lives on the
 * device (mobile/support.ts).
 */

const load = () => import('@capgo/native-purchases');

function isCancel(e: unknown): boolean {
  const code = (e as { code?: unknown } | null)?.code;
  const msg = e instanceof Error ? e.message : String(e);
  return code === 'USER_CANCELED' || /user cancel/i.test(msg);
}

function isPending(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /pending|not purchased/i.test(msg);
}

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
          .filter((p) => (SUPPORT_PRODUCT_IDS as readonly string[]).includes(p.identifier))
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
          // Android: consume it, so the same amount can be bought again.
          isConsumable: true,
        });
        return { kind: 'bought', purchaseDate: tx.purchaseDate };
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
  };
}
