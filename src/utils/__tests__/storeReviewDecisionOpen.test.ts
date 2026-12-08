import { describe, it, expect } from 'vitest';
import {
  ENGAGED_DAYS,
  ENGAGED_WINDOW_DAYS,
  engagedDays,
  noteDayUsed,
  shouldAskForReview,
  type StoreReviewState,
} from '../storeReviewDecision';

/** A state that passes both usage gates, never asked. */
const seasoned = (over: Partial<StoreReviewState> = {}): StoreReviewState => ({
  firstDay: '2026-11-01',
  lastDay: '2026-11-08',
  daysUsed: 5,
  lastAskedDay: null,
  ...over,
});

describe('the open moment is the one agreed', () => {
  it('the open moment waits for 3 different days within the last 7 (2026-12-08)', () => {
    expect(ENGAGED_DAYS).toBe(3);
    expect(ENGAGED_WINDOW_DAYS).toBe(7);
  });
});

describe('noteDayUsed — a record from before the dates were kept', () => {
  it('already counted today: notes today, so the update does not cost the first day', () => {
    const s = seasoned({ lastDay: '2026-12-08' });
    expect(noteDayUsed(s, '2026-12-08')).toEqual({ ...s, recentDays: ['2026-12-08'] });
  });

  it('then counts a day once as before', () => {
    const once = noteDayUsed(seasoned({ lastDay: '2026-12-08' }), '2026-12-08');
    expect(noteDayUsed(once, '2026-12-08')).toBe(once);
  });
});

describe('recentDays and engagedDays', () => {
  it('keeps only the days within the last 7, newest last', () => {
    let s = noteDayUsed(null, '2026-12-01');
    for (const d of ['2026-12-02', '2026-12-04', '2026-12-07', '2026-12-08']) s = noteDayUsed(s, d);
    // 1 Dec is 7 days before 8 Dec, so it has left the window; 2 Dec is the oldest day still in it.
    expect(s.recentDays).toEqual(['2026-12-02', '2026-12-04', '2026-12-07', '2026-12-08']);
    expect(s.daysUsed).toBe(5);
  });

  it('counts the distinct days of the window ending today', () => {
    const s = seasoned({ recentDays: ['2026-12-02', '2026-12-04', '2026-12-08'] });
    expect(engagedDays(s, '2026-12-08')).toBe(3);
    // Two weeks on, none of them is within 7 days any more.
    expect(engagedDays(s, '2026-12-20')).toBe(0);
  });

  it('a record from before this existed has no days yet', () => {
    expect(engagedDays(seasoned(), '2026-12-08')).toBe(0);
  });

  it('a garbled day counts for nothing', () => {
    expect(engagedDays(seasoned({ recentDays: ['nonsense', '2026-12-08'] }), '2026-12-08')).toBe(1);
  });
});

describe('shouldAskForReview — the open moment', () => {
  const engaged = (over: Partial<StoreReviewState> = {}) =>
    seasoned({
      // A newer install: far short of 5 days used and 7 days since first.
      firstDay: '2026-12-02',
      lastDay: '2026-12-08',
      daysUsed: 3,
      recentDays: ['2026-12-02', '2026-12-05', '2026-12-08'],
      ...over,
    });

  it('asks on the 3rd day of use within a week, without the 5-day and 7-day gates', () => {
    expect(shouldAskForReview(engaged(), '2026-12-08', { needsEngaged: true })).toBe(true);
  });

  it('the other moments still wait for their own gates', () => {
    expect(shouldAskForReview(engaged(), '2026-12-08')).toBe(false);
  });

  it('not with only 2 days in the window', () => {
    const s = engaged({ recentDays: ['2026-12-05', '2026-12-08'] });
    expect(shouldAskForReview(s, '2026-12-08', { needsEngaged: true })).toBe(false);
  });

  it('keeps the 120-day break', () => {
    const asked = engaged({ lastAskedDay: '2026-11-20' });
    expect(shouldAskForReview(asked, '2026-12-08', { needsEngaged: true })).toBe(false);
  });
});
