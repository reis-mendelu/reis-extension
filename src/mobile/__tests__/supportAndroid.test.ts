import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Android's half of support.test.ts: Play purchases that must be granted once and
// consumed only after the badge is saved. Split out for length.
import type { SupportStore } from '../purchases';

const logError = vi.hoisted(() => vi.fn());
vi.mock('../../utils/reportError', () => ({ logError }));

const db = vi.hoisted(() => new Map<string, unknown>());
vi.mock('../../services/storage/IndexedDBService', () => ({
  SUPPORTER_UNTIL_KEY: 'supporter_until',
  SUPPORT_GRANTED_KEY: 'supporter_granted',
  IndexedDBService: {
    get: vi.fn(async (_s: string, key: string) => db.get(key)),
    set: vi.fn(async (_s: string, key: string, value: unknown) => {
      db.set(key, value);
    }),
    setMany: vi.fn(async (_s: string, entries: [string, unknown][]) => {
      for (const [key, value] of entries) db.set(key, value);
    }),
  },
}));

import { buySupport, loadSupport, recoverSupportPurchases } from '../support';
import { setSupportStore } from '../purchases';
import { useAppStore } from '../../store/useAppStore';

const DAY = 24 * 60 * 60 * 1000;
const product = (amount: number) => ({
  id: `cz.reis.app.support.${amount}`,
  price: amount,
  priceString: `${amount} Kč`,
  currencyCode: 'CZK',
});

function fakeStore(over: Partial<SupportStore> = {}): SupportStore {
  return {
    restorable: false,
    products: vi.fn(async () => [product(49), product(99), product(249)]),
    buy: vi.fn(async () => ({ kind: 'bought' as const, purchaseDate: '2026-12-02T10:00:00Z' })),
    history: vi.fn(async () => []),
    unfinished: vi.fn(async () => []),
    finish: vi.fn(async () => {}),
    ...over,
  };
}

beforeEach(() => {
  db.clear();
  logError.mockClear();
  useAppStore.setState({ supportProducts: [], supporterUntil: null });
});
afterEach(() => setSupportStore(null));

describe('Podpořit reIS on Android', () => {
  describe('Android: purchases Play still holds', () => {
    const paid = {
      token: 'tok-1',
      productIdentifier: 'cz.reis.app.support.99',
      purchaseDate: new Date(Date.now() - DAY).toISOString(),
    };

    it('a purchase that finished outside the call is granted once and consumed', async () => {
      const finish = vi.fn(async () => {});
      setSupportStore(fakeStore({ unfinished: vi.fn(async () => [paid]), finish }));
      await recoverSupportPurchases();
      const end = useAppStore.getState().supporterUntil!;
      expect(Date.parse(end)).toBe(Date.parse(paid.purchaseDate) + 30 * DAY);
      expect(finish).toHaveBeenCalledWith('tok-1');
      expect(db.get('supporter_granted')).toEqual(['tok-1']);
      // Still unconsumed on the next start (the consume failed): never granted twice.
      await recoverSupportPurchases();
      expect(useAppStore.getState().supporterUntil).toBe(end);
    });

    it('a purchase granted by the buy call is consumed later but not granted again', async () => {
      setSupportStore(
        fakeStore({
          buy: vi.fn(async () => ({
            kind: 'bought' as const,
            purchaseDate: paid.purchaseDate,
            token: 'tok-1',
          })),
          unfinished: vi.fn(async () => [paid]),
        })
      );
      await buySupport('cz.reis.app.support.99');
      const end = useAppStore.getState().supporterUntil;
      await recoverSupportPurchases();
      expect(useAppStore.getState().supporterUntil).toBe(end);
    });

    it('a failed consume is logged and retried at the next start, without a second grant', async () => {
      const finish = vi
        .fn<(token: string) => Promise<void>>()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce(undefined);
      setSupportStore(fakeStore({ unfinished: vi.fn(async () => [paid]), finish }));
      await recoverSupportPurchases();
      const end = useAppStore.getState().supporterUntil;
      expect(end).not.toBeNull();
      expect(logError).toHaveBeenCalled();
      await recoverSupportPurchases();
      expect(finish).toHaveBeenCalledTimes(2);
      expect(useAppStore.getState().supporterUntil).toBe(end);
    });

    it('loadSupport runs the recovery', async () => {
      const unfinished = vi.fn(async () => []);
      setSupportStore(fakeStore({ unfinished }));
      await loadSupport();
      expect(unfinished).toHaveBeenCalled();
    });

    it('a purchase the device could not record is not consumed: Play keeps the only copy', async () => {
      const { IndexedDBService } = await import('../../services/storage/IndexedDBService');
      vi.mocked(IndexedDBService.setMany).mockRejectedValueOnce(new Error('quota'));
      const finish = vi.fn(async () => {});
      setSupportStore(fakeStore({ unfinished: vi.fn(async () => [paid]), finish }));
      await recoverSupportPurchases();
      expect(finish).not.toHaveBeenCalled();
      expect(db.has('supporter_granted')).toBe(false);
    });

    it('the days and the token are written in one transaction', async () => {
      const { IndexedDBService } = await import('../../services/storage/IndexedDBService');
      setSupportStore(fakeStore({ unfinished: vi.fn(async () => [paid]) }));
      await recoverSupportPurchases();
      const keys = vi
        .mocked(IndexedDBService.setMany)
        .mock.calls.at(-1)![1]
        .map(([k]) => k);
      expect(keys).toEqual(['supporter_until', 'supporter_granted']);
    });
  });

  describe('Android: the buy call and failed saves', () => {
    const DATE = new Date(Date.now() - DAY).toISOString();
    const bought = { kind: 'bought' as const, purchaseDate: DATE, token: 'tok-9' };

    it('a purchase is consumed only after its days are saved', async () => {
      const finish = vi.fn(async () => {});
      setSupportStore(fakeStore({ buy: vi.fn(async () => bought), finish }));
      await buySupport('cz.reis.app.support.99');
      expect(db.get('supporter_granted')).toEqual(['tok-9']);
      expect(finish).toHaveBeenCalledWith('tok-9');
    });

    it('a purchase whose save failed is not consumed: Play keeps it for the next start', async () => {
      const { IndexedDBService } = await import('../../services/storage/IndexedDBService');
      vi.mocked(IndexedDBService.setMany).mockRejectedValueOnce(new Error('quota'));
      const finish = vi.fn(async () => {});
      setSupportStore(fakeStore({ buy: vi.fn(async () => bought), finish }));
      expect((await buySupport('cz.reis.app.support.99')).kind).toBe('bought');
      expect(useAppStore.getState().supporterUntil).not.toBeNull();
      expect(finish).not.toHaveBeenCalled();
    });

    it('a retry after a failed save saves the same end, never 30 more days', async () => {
      const { IndexedDBService } = await import('../../services/storage/IndexedDBService');
      vi.mocked(IndexedDBService.setMany).mockRejectedValueOnce(new Error('quota'));
      const held = {
        token: 'tok-7',
        productIdentifier: 'cz.reis.app.support.49',
        purchaseDate: DATE,
      };
      const finish = vi.fn(async () => {});
      setSupportStore(fakeStore({ unfinished: vi.fn(async () => [held]), finish }));
      await recoverSupportPurchases();
      const end = useAppStore.getState().supporterUntil;
      expect(finish).not.toHaveBeenCalled();
      await recoverSupportPurchases();
      expect(useAppStore.getState().supporterUntil).toBe(end);
      expect(db.get('supporter_until')).toBe(end);
      expect(db.get('supporter_granted')).toEqual(['tok-7']);
      expect(finish).toHaveBeenCalledWith('tok-7');
    });

    it('an unreadable token list grants nothing, writes nothing and consumes nothing', async () => {
      const { IndexedDBService } = await import('../../services/storage/IndexedDBService');
      db.set('supporter_granted', ['old']);
      vi.mocked(IndexedDBService.get).mockImplementation(async (_s: string, key: string) => {
        if (key === 'supporter_granted') throw new Error('read');
        return db.get(key);
      });
      const held = {
        token: 'tok-8',
        productIdentifier: 'cz.reis.app.support.49',
        purchaseDate: DATE,
      };
      const finish = vi.fn(async () => {});
      setSupportStore(fakeStore({ unfinished: vi.fn(async () => [held]), finish }));
      await recoverSupportPurchases();
      expect(useAppStore.getState().supporterUntil).toBeNull();
      expect(db.get('supporter_granted')).toEqual(['old']);
      expect(finish).not.toHaveBeenCalled();
      vi.mocked(IndexedDBService.get).mockImplementation(async (_s: string, key: string) =>
        db.get(key)
      );
    });
  });
});
