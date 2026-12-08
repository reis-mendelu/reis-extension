import { describe, it, expect } from 'vitest';
import {
  ASK_COOLDOWN_DAYS,
  ENGAGED_DAYS,
  ENGAGED_WINDOW_DAYS,
  engagedDays,
  MIN_DAYS_SINCE_FIRST,
  MIN_DAYS_USED,
  MIN_FILES_OPENED,
  MIN_FILE_DWELL_MS,
  filesToCredit,
  markAsked,
  noteDayUsed,
  noteFilesOpened,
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

describe('the gates are the ones agreed', () => {
  it('5 days of use, 7 days since first launch, 120 days between asks', () => {
    expect(MIN_DAYS_USED).toBe(5);
    expect(MIN_DAYS_SINCE_FIRST).toBe(7);
    expect(ASK_COOLDOWN_DAYS).toBe(120);
  });

  it('the file moment waits for the 3rd file opened in reIS', () => {
    expect(MIN_FILES_OPENED).toBe(3);
  });

  it('the open moment waits for 3 different days within the last 7 (2026-12-08)', () => {
    expect(ENGAGED_DAYS).toBe(3);
    expect(ENGAGED_WINDOW_DAYS).toBe(7);
  });
});

describe('noteDayUsed', () => {
  it('starts the record on the first day', () => {
    expect(noteDayUsed(null, '2026-11-15')).toEqual({
      firstDay: '2026-11-15',
      lastDay: '2026-11-15',
      daysUsed: 1,
      lastAskedDay: null,
      recentDays: ['2026-11-15'],
    });
  });

  it('counts a day once, however often the app opens that day', () => {
    const one = noteDayUsed(null, '2026-11-15');
    expect(noteDayUsed(one, '2026-11-15')).toBe(one);
  });

  it('counts each new day and keeps the first day and the last ask', () => {
    const s = seasoned({ lastAskedDay: '2026-01-01' });
    expect(noteDayUsed(s, '2026-11-09')).toEqual({
      ...s,
      lastDay: '2026-11-09',
      daysUsed: 6,
      recentDays: ['2026-11-09'],
    });
  });

  it('ignores a day before the last one (a clock set back)', () => {
    const s = seasoned();
    expect(noteDayUsed(s, '2026-11-02')).toBe(s);
  });
});

describe('shouldAskForReview', () => {
  it('never without a record', () => {
    expect(shouldAskForReview(null, '2026-11-15')).toBe(false);
  });

  it('asks once both gates pass and it never asked', () => {
    expect(shouldAskForReview(seasoned(), '2026-11-08')).toBe(true);
  });

  it('not before the 5th day of use', () => {
    expect(shouldAskForReview(seasoned({ daysUsed: 4 }), '2026-11-30')).toBe(false);
  });

  it('not before 7 days since the first launch, however many days were used', () => {
    // Day 7 after 1 Nov is 8 Nov; 7 Nov is only 6 days on.
    expect(shouldAskForReview(seasoned({ daysUsed: 9 }), '2026-11-07')).toBe(false);
    expect(shouldAskForReview(seasoned({ daysUsed: 9 }), '2026-11-08')).toBe(true);
  });

  it('not again within 120 days of the last ask', () => {
    const asked = seasoned({ lastAskedDay: '2026-11-08' });
    expect(shouldAskForReview(asked, '2027-03-07')).toBe(false); // day 119
    expect(shouldAskForReview(asked, '2027-03-08')).toBe(true); // day 120
  });

  it('not when the last ask is in the future (a clock set back)', () => {
    expect(shouldAskForReview(seasoned({ lastAskedDay: '2027-01-01' }), '2026-11-20')).toBe(false);
  });

  it('a garbled day refuses rather than asks', () => {
    expect(shouldAskForReview(seasoned({ firstDay: 'nonsense' }), '2026-11-20')).toBe(false);
  });
});

describe('markAsked', () => {
  it('records the day and closes the window', () => {
    const asked = markAsked(seasoned(), '2026-11-10');
    expect(asked.lastAskedDay).toBe('2026-11-10');
    expect(shouldAskForReview(asked, '2026-11-11')).toBe(false);
  });
});

describe('noteFilesOpened', () => {
  it('adds up across days, starting from a record that never counted files', () => {
    const once = noteFilesOpened(seasoned(), '2026-11-08', 1);
    expect(once.filesOpened).toBe(1);
    expect(noteFilesOpened(once, '2026-11-20', 2).filesOpened).toBe(3);
  });

  it('starts a record if the day was never counted', () => {
    expect(noteFilesOpened(null, '2026-11-15', 1)).toEqual({
      firstDay: '2026-11-15',
      lastDay: '2026-11-15',
      daysUsed: 1,
      lastAskedDay: null,
      recentDays: ['2026-11-15'],
      filesOpened: 1,
    });
  });

  it('ignores a count that is not a positive whole number', () => {
    const s = seasoned({ filesOpened: 2 });
    expect(noteFilesOpened(s, '2026-11-08', 0)).toBe(s);
    expect(noteFilesOpened(s, '2026-11-08', Number.NaN)).toBe(s);
  });
});

describe('shouldAskForReview — the file moment', () => {
  it('waits for the 3rd file', () => {
    expect(
      shouldAskForReview(seasoned({ filesOpened: 2 }), '2026-11-08', { needsFiles: true })
    ).toBe(false);
    expect(
      shouldAskForReview(seasoned({ filesOpened: 3 }), '2026-11-08', { needsFiles: true })
    ).toBe(true);
  });

  it('a record from before files were counted has opened none', () => {
    expect(shouldAskForReview(seasoned(), '2026-11-08', { needsFiles: true })).toBe(false);
  });

  it('still needs the day gates, the files alone are not enough', () => {
    expect(
      shouldAskForReview(seasoned({ filesOpened: 9, daysUsed: 4 }), '2026-11-08', {
        needsFiles: true,
      })
    ).toBe(false);
  });

  it('other moments ignore the file count', () => {
    expect(shouldAskForReview(seasoned({ filesOpened: 0 }), '2026-11-08')).toBe(true);
  });
});

describe('filesToCredit', () => {
  it('a file counts only once the reader was open for 30 s', () => {
    expect(MIN_FILE_DWELL_MS).toBe(30_000);
    expect(filesToCredit(29_999, 1)).toBe(0);
    expect(filesToCredit(30_000, 1)).toBe(1);
  });

  // Only the session's total time is known for the iPad reader, and 35 s over
  // three quick flips proves no single file was read for 30 s.
  it('one session credits at most one file, however many it showed', () => {
    expect(filesToCredit(35_000, 3)).toBe(1);
    expect(filesToCredit(10 * 60_000, 5)).toBe(1);
  });

  it('a reader that showed nothing, or a broken clock, credits nothing', () => {
    expect(filesToCredit(60_000, 0)).toBe(0);
    expect(filesToCredit(Number.NaN, 1)).toBe(0);
    expect(filesToCredit(-5, 1)).toBe(0);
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
