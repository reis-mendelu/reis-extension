import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { StoreReviewState } from '../../utils/storeReviewDecision';

// The install-level counter for "reIS asked the OS for a rating". The rule for
// WHEN it asks is in storeReview.test.ts; this file is only about the count.
vi.mock('../../platform', () => ({ getPlatform: () => ({ kind: 'capacitor' }) }));
vi.mock('../../errors/demoMode', () => ({ isDemoMode: () => false }));
vi.mock('../../utils/reportError', () => ({ logError: vi.fn() }));

const db = vi.hoisted(() => new Map<string, unknown>());
vi.mock('../../services/storage/IndexedDBService', () => ({
  STORE_REVIEW_KEY: 'store_review',
  IndexedDBService: {
    get: vi.fn(async (_store: string, key: string) => db.get(key)),
    set: vi.fn(async (_store: string, key: string, value: unknown) => void db.set(key, value)),
  },
}));

const trackFeatureSignal = vi.hoisted(() => vi.fn(async (_signal: string) => true));
vi.mock('../../api/featureUsage', () => ({ trackFeatureSignal }));

const requestReview = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('@capacitor-community/in-app-review', () => ({ InAppReview: { requestReview } }));

const KEY = 'store_review';
const seasoned: StoreReviewState = {
  firstDay: '2026-11-01',
  lastDay: '2026-11-15',
  daysUsed: 5,
  lastAskedDay: null,
};

const load = () => import('../storeReview');

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-15T11:00:00Z'));
  db.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('store-rating ask counter', () => {
  it('counts the ask once the OS has been asked, under the moment’s own label', async () => {
    db.set(KEY, seasoned);
    const { maybeAskForStoreReview } = await load();
    await maybeAskForStoreReview('exam_registered');
    expect(trackFeatureSignal).not.toHaveBeenCalled();
    await vi.runAllTimersAsync();
    expect(trackFeatureSignal).toHaveBeenCalledTimes(1);
    expect(trackFeatureSignal).toHaveBeenCalledWith('store_review_asked_exam');
  });

  it('counts the file moment under its own label', async () => {
    db.set(KEY, { ...seasoned, filesOpened: 3 });
    const { maybeAskForStoreReview } = await load();
    await maybeAskForStoreReview('file_reader_closed');
    await vi.runAllTimersAsync();
    expect(trackFeatureSignal).toHaveBeenCalledWith('store_review_asked_file');
  });

  it('counts nothing when no ask was made', async () => {
    db.set(KEY, { ...seasoned, daysUsed: 2 });
    const { maybeAskForStoreReview } = await load();
    await maybeAskForStoreReview('exam_registered');
    await vi.runAllTimersAsync();
    expect(trackFeatureSignal).not.toHaveBeenCalled();
  });

  it('counts nothing when the plugin refused (Android outside Play)', async () => {
    db.set(KEY, seasoned);
    requestReview.mockRejectedValueOnce(new Error('Request review task Failed'));
    const { maybeAskForStoreReview } = await load();
    await maybeAskForStoreReview('exam_registered');
    await vi.runAllTimersAsync();
    expect(trackFeatureSignal).not.toHaveBeenCalled();
    expect((db.get(KEY) as StoreReviewState).unreportedAsk ?? null).toBeNull();
  });

  it('clears the pending count once reIS has it', async () => {
    db.set(KEY, seasoned);
    const { maybeAskForStoreReview } = await load();
    await maybeAskForStoreReview('exam_registered');
    await vi.runAllTimersAsync();
    expect((db.get(KEY) as StoreReviewState).unreportedAsk ?? null).toBeNull();
  });

  it('keeps a failed send and retries it at the next open, without asking the OS again', async () => {
    db.set(KEY, seasoned);
    trackFeatureSignal.mockResolvedValueOnce(false);
    const { maybeAskForStoreReview, noteAppUsedToday } = await load();
    await maybeAskForStoreReview('exam_registered');
    await vi.runAllTimersAsync();
    expect((db.get(KEY) as StoreReviewState).unreportedAsk).toBe('store_review_asked_exam');

    vi.setSystemTime(new Date('2026-11-16T11:00:00Z'));
    await noteAppUsedToday();
    expect(trackFeatureSignal).toHaveBeenCalledTimes(2);
    expect(trackFeatureSignal).toHaveBeenLastCalledWith('store_review_asked_exam');
    expect((db.get(KEY) as StoreReviewState).unreportedAsk ?? null).toBeNull();
    expect(requestReview).toHaveBeenCalledTimes(1);
  });

  it('overlapping retries share one send, so a failed one is not cleared by the other', async () => {
    // Like the real latch: a label already in flight answers true at once.
    const inFlight = new Set<string>();
    let finish: (ok: boolean) => void = () => {};
    trackFeatureSignal.mockImplementation(async (signal: string) => {
      if (inFlight.has(signal)) return true;
      inFlight.add(signal);
      const ok = await new Promise<boolean>((resolve) => (finish = resolve));
      if (!ok) inFlight.delete(signal);
      return ok;
    });
    db.set(KEY, {
      ...seasoned,
      lastAskedDay: '2026-11-15',
      unreportedAsk: 'store_review_asked_exam',
    });
    vi.setSystemTime(new Date('2026-11-16T11:00:00Z'));
    const { noteAppUsedToday } = await load();
    const first = noteAppUsedToday();
    const second = noteAppUsedToday();
    await vi.advanceTimersByTimeAsync(0);
    finish(false);
    await Promise.all([first, second]);
    expect((db.get(KEY) as StoreReviewState).unreportedAsk).toBe('store_review_asked_exam');
  });
});
