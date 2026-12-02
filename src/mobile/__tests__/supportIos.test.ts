import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// iOS's half of support.test.ts: the Apple ID's history decides the badge.
import type { SupportStore } from '../purchases';

const logError = vi.hoisted(() => vi.fn());
vi.mock('../../utils/reportError', () => ({ logError }));

const db = vi.hoisted(() => new Map<string, unknown>());
vi.mock('../../services/storage/IndexedDBService', () => ({
  SUPPORTER_UNTIL_KEY: 'supporter_until',
  SUPPORT_GRANTED_KEY: 'supporter_granted',
  IndexedDBService: {
    get: vi.fn(async (_s: string, key: string) => db.get(key)),
    delete: vi.fn(async (_s: string, key: string) => {
      db.delete(key);
    }),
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

describe('Podpořit reIS on iOS', () => {
  describe('iOS: the Apple ID history is the record', () => {
    const DATE = new Date(Date.now() - DAY).toISOString();
    const p99 = { productIdentifier: 'cz.reis.app.support.99', purchaseDate: DATE };

    it('a refunded purchase takes its badge away', async () => {
      db.set('supporter_until', new Date(Date.now() + 29 * DAY).toISOString());
      useAppStore.setState({ supporterUntil: db.get('supporter_until') as string });
      const history = vi.fn(async () => [{ ...p99, revocationDate: new Date().toISOString() }]);
      setSupportStore(fakeStore({ restorable: true, history }));
      await recoverSupportPurchases();
      expect(useAppStore.getState().supporterUntil).toBeNull();
      expect(db.has('supporter_until')).toBe(false);
    });

    it('a history that cannot be read keeps the saved badge', async () => {
      const kept = new Date(Date.now() + 29 * DAY).toISOString();
      useAppStore.setState({ supporterUntil: kept });
      const history = vi.fn(async () => {
        throw new Error('offline');
      });
      setSupportStore(fakeStore({ restorable: true, history }));
      await recoverSupportPurchases();
      expect(useAppStore.getState().supporterUntil).toBe(kept);
    });

    it('a purchase a resume already counted is not counted again by the buy', async () => {
      const history = vi.fn(async () => [p99]);
      setSupportStore(
        fakeStore({
          restorable: true,
          history,
          buy: vi.fn(async () => {
            // The resume's history read lands while the store sheet is up.
            await recoverSupportPurchases();
            return { kind: 'bought' as const, purchaseDate: DATE };
          }),
        })
      );
      const r = await buySupport('cz.reis.app.support.99');
      expect(r).toEqual({
        kind: 'bought',
        end: new Date(Date.parse(DATE) + 30 * DAY).toISOString(),
      });
    });

    it("a purchase a resume counted is not counted again when the buy's own read fails", async () => {
      const p249 = {
        productIdentifier: 'cz.reis.app.support.249',
        purchaseDate: new Date(Date.now() - 2 * DAY).toISOString(),
      };
      let reads = 0;
      const history = vi.fn(async () => {
        reads += 1;
        if (reads > 1) throw new Error('offline');
        return [p249];
      });
      setSupportStore(
        fakeStore({
          restorable: true,
          history,
          buy: vi.fn(async () => {
            await recoverSupportPurchases();
            return { kind: 'bought' as const, purchaseDate: p249.purchaseDate };
          }),
        })
      );
      const r = await buySupport('cz.reis.app.support.249');
      expect(r).toEqual({
        kind: 'bought',
        end: new Date(Date.parse(p249.purchaseDate) + 30 * DAY).toISOString(),
      });
    });

    it('an older history read never lands after a newer one', async () => {
      const p49 = { productIdentifier: 'cz.reis.app.support.49', purchaseDate: DATE };
      let releaseOld: () => void = () => {};
      let calls = 0;
      const history = vi.fn(async () => {
        calls += 1;
        // The first (resume) read is slow and saw no purchase yet.
        if (calls === 1) {
          await new Promise<void>((r) => (releaseOld = r));
          return [];
        }
        return [p49];
      });
      setSupportStore(fakeStore({ restorable: true, history }));
      const resume = recoverSupportPurchases();
      const later = recoverSupportPurchases();
      await vi.waitFor(() => expect(calls).toBe(1));
      releaseOld();
      await Promise.all([resume, later]);
      expect(useAppStore.getState().supporterUntil).toBe(
        new Date(Date.parse(DATE) + 30 * DAY).toISOString()
      );
    });

    it('a write that failed is tried again by the next read giving the same end', async () => {
      const { IndexedDBService } = await import('../../services/storage/IndexedDBService');
      vi.mocked(IndexedDBService.set).mockRejectedValueOnce(new Error('quota'));
      setSupportStore(fakeStore({ restorable: true, history: vi.fn(async () => [p99]) }));
      await recoverSupportPurchases();
      expect(db.has('supporter_until')).toBe(false);
      await recoverSupportPurchases();
      expect(db.get('supporter_until')).toBe(useAppStore.getState().supporterUntil);
    });
  });
});
