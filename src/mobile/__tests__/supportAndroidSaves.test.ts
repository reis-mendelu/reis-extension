import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Android, continued from supportAndroid.test.ts: the buy call, and saves that
// fail. Split out for length.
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

import { buySupport, recoverSupportPurchases } from '../support';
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

describe('Podpořit reIS on Android, saves', () => {
  describe('Android: the buy call and failed saves', () => {
    const DATE = new Date(Date.now() - DAY).toISOString();
    const bought = { kind: 'bought' as const, purchaseDate: DATE, token: 'tok-9' };

    it('a purchase is consumed only after its days are saved', async () => {
      const seenAtConsume: unknown[] = [];
      const finish = vi.fn(async () => {
        seenAtConsume.push(db.get('supporter_until'), db.get('supporter_granted'));
      });
      setSupportStore(fakeStore({ buy: vi.fn(async () => bought), finish }));
      await buySupport('cz.reis.app.support.99');
      expect(finish).toHaveBeenCalledWith('tok-9');
      // Both were already on the device when Play's copy was consumed.
      expect(seenAtConsume[0]).toBe(useAppStore.getState().supporterUntil);
      expect(seenAtConsume[1]).toEqual(['tok-9']);
    });

    it('a paid purchase the device cannot record yet is deferred, not thanked with a wrong date', async () => {
      const { IndexedDBService } = await import('../../services/storage/IndexedDBService');
      vi.mocked(IndexedDBService.get).mockImplementation(async (_s: string, key: string) => {
        if (key === 'supporter_granted') throw new Error('read');
        return db.get(key);
      });
      const finish = vi.fn(async () => {});
      setSupportStore(fakeStore({ buy: vi.fn(async () => bought), finish }));
      expect(await buySupport('cz.reis.app.support.99')).toEqual({ kind: 'deferred' });
      expect(useAppStore.getState().supporterUntil).toBeNull();
      expect(finish).not.toHaveBeenCalled();
      vi.mocked(IndexedDBService.get).mockImplementation(async (_s: string, key: string) =>
        db.get(key)
      );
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
      expect(db.get('supporter_granted')).toContain('tok-7');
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

    it('a later save carries an earlier unsaved token, so neither is granted again', async () => {
      const { IndexedDBService } = await import('../../services/storage/IndexedDBService');
      vi.mocked(IndexedDBService.setMany).mockRejectedValueOnce(new Error('quota'));
      const a = { kind: 'bought' as const, purchaseDate: DATE, token: 'tok-A' };
      const b = { kind: 'bought' as const, purchaseDate: DATE, token: 'tok-B' };
      const buy = vi.fn().mockResolvedValueOnce(a).mockResolvedValueOnce(b);
      setSupportStore(fakeStore({ buy }));
      await buySupport('cz.reis.app.support.49');
      await buySupport('cz.reis.app.support.99');
      // Two purchases, 60 days, both tokens with that end in one write.
      const sixty = new Date(Date.parse(DATE) + 60 * DAY).toISOString();
      expect(db.get('supporter_granted')).toEqual(['tok-A', 'tok-B']);
      expect(db.get('supporter_until')).toBe(sixty);
      // The next start still finds both unconsumed in Play: neither adds days.
      setSupportStore(
        fakeStore({
          unfinished: vi.fn(async () => [
            { token: 'tok-A', productIdentifier: 'cz.reis.app.support.49', purchaseDate: DATE },
            { token: 'tok-B', productIdentifier: 'cz.reis.app.support.99', purchaseDate: DATE },
          ]),
        })
      );
      await recoverSupportPurchases();
      expect(useAppStore.getState().supporterUntil).toBe(sixty);
    });
  });
});
