import { beforeEach, describe, expect, it, vi } from 'vitest';

let platform: 'ios' | 'android' = 'android';
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => platform } }));
vi.mock('../../utils/reportError', () => ({ logError: vi.fn() }));

const plugin = vi.hoisted(() => ({
  purchaseProduct: vi.fn(),
  getPurchases: vi.fn(),
  consumePurchase: vi.fn(async () => {}),
}));
vi.mock('@capgo/native-purchases', () => ({
  PURCHASE_TYPE: { INAPP: 'inapp', SUBS: 'subs' },
  NativePurchases: plugin,
}));

import { nativeSupportStore } from '../purchasesNative';

/** A plugin rejection as Capacitor delivers it: an Error with a `code`. */
const rejection = (message: string, code?: string) =>
  Object.assign(new Error(message), code ? { code } : {});

beforeEach(() => {
  vi.clearAllMocks();
  platform = 'android';
});

describe('the native store adapter', () => {
  it.each([
    ['Android cancel', rejection('Purchase is not purchased', 'USER_CANCELED'), 'cancelled'],
    ['iOS cancel', rejection('User cancelled'), 'cancelled'],
    ['Android pending', rejection('Purchase is pending', 'PURCHASE_PENDING'), 'pending'],
    ['iOS pending', rejection('Transaction pending'), 'pending'],
    // Every other Play failure is "Purchase is not purchased" with its own code.
    ['Play offline', rejection('Purchase is not purchased', 'SERVICE_UNAVAILABLE'), 'failed'],
    ['already owned', rejection('Purchase is not purchased', 'ITEM_ALREADY_OWNED'), 'failed'],
    [
      'billing unavailable',
      rejection('Purchase is not purchased', 'BILLING_UNAVAILABLE'),
      'failed',
    ],
  ])('%s → %s', async (_name, error, kind) => {
    plugin.purchaseProduct.mockRejectedValueOnce(error);
    expect((await nativeSupportStore().buy('cz.reis.app.support.99')).kind).toBe(kind);
  });

  it('a purchase carries the purchase date and Play token', async () => {
    plugin.purchaseProduct.mockResolvedValueOnce({
      transactionId: 't',
      productIdentifier: 'cz.reis.app.support.99',
      purchaseDate: '2026-12-02T10:00:00Z',
      purchaseToken: 'tok',
    });
    expect(await nativeSupportStore().buy('cz.reis.app.support.99')).toEqual({
      kind: 'bought',
      purchaseDate: '2026-12-02T10:00:00Z',
      token: 'tok',
    });
    expect(plugin.purchaseProduct).toHaveBeenCalledWith(
      expect.objectContaining({ isConsumable: false, productType: 'inapp' })
    );
  });

  it('Android lists only paid support purchases Play still holds', async () => {
    plugin.getPurchases.mockResolvedValueOnce({
      purchases: [
        {
          productIdentifier: 'cz.reis.app.support.99',
          purchaseState: '1',
          purchaseToken: 'a',
          purchaseDate: 'd',
        },
        {
          productIdentifier: 'cz.reis.app.support.49',
          purchaseState: '2',
          purchaseToken: 'b',
          purchaseDate: 'd',
        },
        { productIdentifier: 'other', purchaseState: '1', purchaseToken: 'c', purchaseDate: 'd' },
      ],
    });
    expect(await nativeSupportStore().unfinished()).toEqual([
      { token: 'a', productIdentifier: 'cz.reis.app.support.99', purchaseDate: 'd' },
    ]);
    await nativeSupportStore().finish('a');
    expect(plugin.consumePurchase).toHaveBeenCalledWith({ purchaseToken: 'a' });
  });

  it('iOS has nothing unfinished and consumes nothing', async () => {
    platform = 'ios';
    expect(await nativeSupportStore().unfinished()).toEqual([]);
    await nativeSupportStore().finish('a');
    expect(plugin.getPurchases).not.toHaveBeenCalled();
    expect(plugin.consumePurchase).not.toHaveBeenCalled();
  });
});
