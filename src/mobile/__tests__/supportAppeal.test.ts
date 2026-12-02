import { beforeEach, describe, expect, it, vi } from 'vitest';

const logError = vi.hoisted(() => vi.fn());
vi.mock('../../utils/reportError', () => ({ logError }));

const demo = vi.hoisted(() => ({ on: false }));
vi.mock('../../errors/demoMode', async (orig) => ({
  ...(await orig<typeof import('../../errors/demoMode')>()),
  isDemoMode: () => demo.on,
}));

const db = vi.hoisted(() => ({ map: new Map<string, unknown>(), failSet: false }));
vi.mock('../../services/storage/IndexedDBService', () => ({
  STORE_REVIEW_KEY: 'store_review',
  SUPPORT_APPEAL_KEY: 'support_appeal',
  IndexedDBService: {
    get: vi.fn(async (_s: string, key: string) => db.map.get(key)),
    set: vi.fn(async (_s: string, key: string, value: unknown) => {
      if (db.failSet) throw new Error('quota');
      db.map.set(key, value);
    }),
  },
}));


// A fresh module per test: it remembers this session's answers and sightings.
let answerSupportRow: typeof import('../supportAppeal').answerSupportRow;
let markSupportRowSeen: typeof import('../supportAppeal').markSupportRowSeen;
let refreshSupportAppeal: typeof import('../supportAppeal').refreshSupportAppeal;
let useAppStore: typeof import('../../store/useAppStore').useAppStore;

const product = {
  id: 'cz.reis.app.support.99',
  price: 99,
  priceString: '99 Kč',
  currencyCode: 'CZK',
};
const OCT = { today: '2026-10-01', now: Date.parse('2026-10-01T10:00:00Z') };
const log = () => db.map.get('support_appeal') as { open: unknown; asks: number } | undefined;

beforeEach(async () => {
  vi.resetModules();
  ({ answerSupportRow, markSupportRowSeen, refreshSupportAppeal } =
    await import('../supportAppeal'));
  ({ useAppStore } = await import('../../store/useAppStore'));
  db.map.clear();
  db.failSet = false;
  demo.on = false;
  logError.mockClear();
  db.map.set('store_review', { firstDay: '2026-09-01' });
  useAppStore.setState({
    supportProducts: [product],
    supporterUntil: null,
    supportRow: null,
    supportRowSeenId: null,
  });
});

describe("the support rows' record on the phone", () => {
  it('an ask is written to the device and put in Novinky', async () => {
    await refreshSupportAppeal(OCT);
    expect(log()?.open).toEqual({ kind: 'appeal', id: 'appeal:2026-10:1' });
    expect(useAppStore.getState().supportRow).toEqual({ kind: 'appeal', id: 'appeal:2026-10:1' });
  });

  it('reads the install day from the store-rating record: none yet, no ask', async () => {
    db.map.delete('store_review');
    await refreshSupportAppeal(OCT);
    expect(useAppStore.getState().supportRow).toBeNull();
  });

  it('a record it cannot write shows no new row: an unlimited appeal is the one thing it must not be', async () => {
    db.failSet = true;
    await refreshSupportAppeal(OCT);
    expect(useAppStore.getState().supportRow).toBeNull();
    expect(logError).toHaveBeenCalled();
  });

  it('"Teď ne" takes it out of Novinky and is remembered', async () => {
    await refreshSupportAppeal(OCT);
    await answerSupportRow(OCT.today);
    expect(useAppStore.getState().supportRow).toBeNull();
    expect(log()?.open).toBeNull();
    await refreshSupportAppeal({ today: '2026-10-07', now: Date.parse('2026-10-07T10:00:00Z') });
    expect(useAppStore.getState().supportRow).toBeNull();
    await refreshSupportAppeal({ today: '2026-10-08', now: Date.parse('2026-10-08T10:00:00Z') });
    expect(useAppStore.getState().supportRow?.id).toBe('appeal:2026-10:2');
  });

  it('a start and an answer racing each other lose no ask', async () => {
    await refreshSupportAppeal(OCT);
    await Promise.all([answerSupportRow(OCT.today), refreshSupportAppeal(OCT)]);
    expect(log()?.asks).toBe(1);
    expect(log()?.open).toBeNull();
  });

  it('a start queued before the tap cannot bring the answered row back', async () => {
    await refreshSupportAppeal(OCT);
    db.map.set('support_appeal', { ...(log() as object) });
    await Promise.all([refreshSupportAppeal(OCT), answerSupportRow(OCT.today)]);
    expect(useAppStore.getState().supportRow).toBeNull();
    expect(log()?.open).toBeNull();
  });

  it('seeing it in Novinky is remembered, so the bell stops counting it after a restart', async () => {
    await refreshSupportAppeal(OCT);
    await markSupportRowSeen();
    expect(useAppStore.getState().supportRowSeenId).toBe('appeal:2026-10:1');
    useAppStore.setState({ supportRowSeenId: null });
    await refreshSupportAppeal(OCT);
    expect(useAppStore.getState().supportRowSeenId).toBe('appeal:2026-10:1');
  });

  it('the demo (App Review) is never asked', async () => {
    demo.on = true;
    await refreshSupportAppeal(OCT);
    expect(useAppStore.getState().supportRow).toBeNull();
    expect(log()).toBeUndefined();
  });
});
