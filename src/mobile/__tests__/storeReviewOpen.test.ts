import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { StoreReviewState } from '../../utils/storeReviewDecision';

let kind: 'capacitor' | 'extension' = 'capacitor';
let demo = false;
vi.mock('../../platform', () => ({ getPlatform: () => ({ kind }) }));
vi.mock('../../errors/demoMode', () => ({ isDemoMode: () => demo }));
const logError = vi.hoisted(() => vi.fn());
vi.mock('../../utils/reportError', () => ({ logError }));

const db = vi.hoisted(() => new Map<string, unknown>());
// A few awaits per call, like a real IndexedDB round trip, so two callers that
// are not serialised really do interleave their reads and writes.
const tick = async () => {
  for (let i = 0; i < 3; i++) await Promise.resolve();
};
vi.mock('../../services/storage/IndexedDBService', () => ({
  STORE_REVIEW_KEY: 'store_review',
  IndexedDBService: {
    get: vi.fn(async (_store: string, key: string) => {
      await tick();
      return db.get(key);
    }),
    set: vi.fn(async (_store: string, key: string, value: unknown) => {
      await tick();
      db.set(key, value);
    }),
  },
}));

const trackFeatureSignal = vi.hoisted(() => vi.fn(async () => true));
vi.mock('../../api/featureUsage', () => ({ trackFeatureSignal }));

const requestReview = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('@capacitor-community/in-app-review', () => ({ InAppReview: { requestReview } }));

const KEY = 'store_review';

async function load() {
  return import('../storeReview');
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.useFakeTimers();
  // Midday in Brno on 15 Nov 2026.
  vi.setSystemTime(new Date('2026-11-15T11:00:00Z'));
  db.clear();
  kind = 'capacitor';
  demo = false;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the open moment (3 different days within a week)', () => {
  // The 3rd day of the week arrives on 15 Nov (the fake clock's day).
  const twoDays: StoreReviewState = {
    firstDay: '2026-11-10',
    lastDay: '2026-11-12',
    daysUsed: 2,
    lastAskedDay: null,
    recentDays: ['2026-11-10', '2026-11-12'],
  };
  let visibility = 'visible';
  beforeEach(() => {
    visibility = 'visible';
    Object.defineProperty(document, 'visibilityState', {
      get: () => visibility,
      configurable: true,
    });
  });

  it('asks the OS once, ENGAGED_OPEN_DELAY_MS after the open that is the 3rd day', async () => {
    db.set(KEY, twoDays);
    const { noteAppUsedToday, ENGAGED_OPEN_DELAY_MS } = await load();
    await noteAppUsedToday();
    await vi.advanceTimersByTimeAsync(ENGAGED_OPEN_DELAY_MS - 1);
    expect(requestReview).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await vi.runAllTimersAsync(); // the OS is asked with no further wait, only the write and import
    expect(requestReview).toHaveBeenCalledTimes(1);
    expect((db.get(KEY) as StoreReviewState).lastAskedDay).toBe('2026-11-15');
    expect(trackFeatureSignal).toHaveBeenCalledWith('store_review_asked_open');
  });

  it('does not ask on the 2nd day', async () => {
    db.set(KEY, { ...twoDays, recentDays: ['2026-11-12'], daysUsed: 1 });
    const { noteAppUsedToday } = await load();
    await noteAppUsedToday();
    await vi.runAllTimersAsync();
    expect(requestReview).not.toHaveBeenCalled();
  });

  it('does not ask on a second open the same day', async () => {
    db.set(KEY, {
      ...twoDays,
      lastDay: '2026-11-15',
      recentDays: ['2026-11-10', '2026-11-12', '2026-11-15'],
    });
    const { noteAppUsedToday } = await load();
    await noteAppUsedToday();
    await vi.runAllTimersAsync();
    expect(requestReview).not.toHaveBeenCalled();
  });

  it('does not ask if the student has left the app in the meantime, and keeps the ask', async () => {
    db.set(KEY, twoDays);
    const { noteAppUsedToday, ENGAGED_OPEN_DELAY_MS } = await load();
    await noteAppUsedToday();
    visibility = 'hidden';
    await vi.advanceTimersByTimeAsync(ENGAGED_OPEN_DELAY_MS + 5000);
    expect(requestReview).not.toHaveBeenCalled();
    expect((db.get(KEY) as StoreReviewState).lastAskedDay).toBeNull();
  });

  it('keeps the ask when the app is hidden at the moment it would be written down', async () => {
    db.set(KEY, twoDays);
    const { noteAppUsedToday, ENGAGED_OPEN_DELAY_MS } = await load();
    await noteAppUsedToday();
    await vi.advanceTimersByTimeAsync(ENGAGED_OPEN_DELAY_MS - 1);
    visibility = 'hidden';
    await vi.advanceTimersByTimeAsync(1);
    await vi.runAllTimersAsync();
    expect(requestReview).not.toHaveBeenCalled();
    expect((db.get(KEY) as StoreReviewState).lastAskedDay).toBeNull();
  });

  it('an update that finds today already counted keeps today in the window', async () => {
    // A record written before the dates were kept: no recentDays, lastDay today.
    db.set(KEY, { ...twoDays, lastDay: '2026-11-15', recentDays: undefined });
    const { noteAppUsedToday } = await load();
    await noteAppUsedToday();
    expect((db.get(KEY) as StoreReviewState).recentDays).toEqual(['2026-11-15']);
  });

  it('never in the extension', async () => {
    kind = 'extension';
    db.set(KEY, twoDays);
    const { noteAppUsedToday } = await load();
    await noteAppUsedToday();
    await vi.runAllTimersAsync();
    expect(requestReview).not.toHaveBeenCalled();
  });
});
