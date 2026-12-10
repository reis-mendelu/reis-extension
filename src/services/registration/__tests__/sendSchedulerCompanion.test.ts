import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runSend, type SendPick } from '../sendScheduler';
import type { AddAnswer } from '../../../api/registration/types';
import { isNow, answer, fakePost } from './sendSchedulerFakes';

/** Sport and its credit: KRED goes only once TVS-VOL got in (#859). */
describe('runSend with a companion pick', () => {
  let opening: number;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-09T01:44:50Z'));
    opening = isNow() + 10_000;
  });
  afterEach(() => vi.useRealTimers());

  it('a companion goes out right after its lead got in, never with it', async () => {
    const SPORT: SendPick = { code: 'TVS-VOL', addValue: '170001' };
    const KRED: SendPick = { code: 'KRED', addValue: '170002', after: 'TVS-VOL' };
    const { post, calls } = fakePost(100, (_n, picks) =>
      answer(Object.fromEntries(picks.map((p) => [p.code, { kind: 'done' as const }])))
    );
    const run = runSend([SPORT, KRED], opening, { now: isNow, post });
    await vi.advanceTimersByTimeAsync(10_000 + 1_000);
    expect(calls.map((c) => c.codes)).toEqual([['TVS-VOL'], ['KRED']]);
    // Sent the moment the lead's answer landed, not at the next 0.4 s tick.
    expect(calls[1]!.at - opening).toBe(100);
    expect((await run.done).results).toEqual({
      'TVS-VOL': { kind: 'done' },
      KRED: { kind: 'done' },
    });
  });

  it('a companion of a refused lead is never sent and carries the lead reason', async () => {
    const SPORT: SendPick = { code: 'TVS-VOL', addValue: '170001' };
    const KRED: SendPick = { code: 'KRED', addValue: '170002', after: 'TVS-VOL' };
    const { post, calls } = fakePost(100, () =>
      answer({ 'TVS-VOL': { kind: 'refused', reason: 'kapacita je naplněna' } })
    );
    const run = runSend([SPORT, KRED], opening, { now: isNow, post });
    await vi.advanceTimersByTimeAsync(10_000 + 1_000);
    expect(calls.map((c) => c.codes)).toEqual([['TVS-VOL']]);
    expect((await run.done).results.KRED).toEqual({
      kind: 'refused',
      reason: 'kapacita je naplněna',
    });
  });

  describe('a companion (review of #859)', () => {
    const SPORT: SendPick = { code: 'TVS-VOL', addValue: '170001' };
    const KRED: SendPick = { code: 'KRED', addValue: '170002', after: 'TVS-VOL' };

    it('retries on the 0.4 s cadence, not as fast as IS answers', async () => {
      const { post, calls } = fakePost(10, (_n, picks) =>
        picks[0]?.code === 'TVS-VOL'
          ? answer({ 'TVS-VOL': { kind: 'done' } })
          : answer({ KRED: { kind: 'notYet', at: null } })
      );
      const run = runSend([SPORT, KRED], opening, { now: isNow, post });
      await vi.advanceTimersByTimeAsync(10_000 + 6_000);
      const kred = calls.filter((c) => c.codes.includes('KRED'));
      // 5 s at 0.4 s: about 13 tries, never hundreds.
      expect(kred.length).toBeLessThanOrEqual(14);
      expect(kred.length).toBeGreaterThan(5);
      expect((await run.done).results.KRED?.kind).toBe('unsent');
    });

    it('gets its own 5 s even when its lead got in late in the backstop', async () => {
      // The lead's only try answers "done" after 33 s; the companion answers after 3 s.
      const post = vi.fn(
        (picks: SendPick[]) =>
          new Promise<AddAnswer>((resolve) => {
            const first = post.mock.calls.length === 1;
            const lead = picks[0]?.code === 'TVS-VOL';
            setTimeout(
              () =>
                resolve(
                  answer({
                    [picks[0]!.code]:
                      lead && !first ? { kind: 'notYet', at: null } : { kind: 'done' },
                  })
                ),
              lead ? 33_000 : 3_000
            );
          })
      );
      const run = runSend([SPORT, KRED], opening, { now: isNow, post });
      await vi.advanceTimersByTimeAsync(10_000 + 45_000);
      expect((await run.done).results).toEqual({
        'TVS-VOL': { kind: 'done' },
        KRED: { kind: 'done' },
      });
    });

    it('waits with its lead when IS moves the lead to a later opening', async () => {
      const { post, calls } = fakePost(100, () =>
        answer({ 'TVS-VOL': { kind: 'notYet', at: '09.12.2026 08:00' } })
      );
      const run = runSend([SPORT, KRED], opening, { now: isNow, post });
      await vi.advanceTimersByTimeAsync(10_000 + 40_000);
      expect(calls.every((c) => !c.codes.includes('KRED'))).toBe(true);
      expect((await run.done).results.KRED).toEqual({
        kind: 'unsent',
        notYetAt: '09.12.2026 08:00',
      });
    });
  });
});
