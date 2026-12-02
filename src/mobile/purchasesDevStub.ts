import type { SupportStore } from './purchases';
import type { SupportPurchaseRecord } from '../utils/supportBadge';

/**
 * `?support=stub` on the dev webapp, and nothing anywhere else:
 * `import.meta.env.DEV` dead-code-strips it out of every shipped build, the
 * way `?eduroam=ios` is (mobile/eduroamNative.ts). The Podpořit chip and sheet
 * sit behind a store a browser does not have, so without this they could not
 * be screenshotted (verify-ui). `?support=restore` behaves like iOS: a store
 * with a history the badge is read back from. A purchase "succeeds" at once and charges nothing.
 */
/** Module scope: supportStore() builds the stub on every call, and the history
 *  must outlive a call for `?support=restore` to restore anything. */
const bought: SupportPurchaseRecord[] = [];

export function devStubStore(): SupportStore | null {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null;
  const mode = new URLSearchParams(window.location.search).get('support');
  if (mode !== 'stub' && mode !== 'restore') return null;
  const product = (amount: number) => ({
    id: `cz.reis.app.support.${amount}`,
    price: amount,
    priceString: `${amount},00 Kč`,
    currencyCode: 'CZK',
  });
  return {
    restorable: mode === 'restore',
    products: async () => [product(49), product(99), product(249)],
    buy: async (productId) => {
      const purchaseDate = new Date().toISOString();
      bought.push({ productIdentifier: productId, purchaseDate });
      return { kind: 'bought', purchaseDate };
    },
    history: async () => [...bought],
    unfinished: async () => [],
    finish: async () => {},
  };
}
