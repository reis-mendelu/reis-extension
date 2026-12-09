import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runSend, SEND, type SendPick } from '../sendScheduler';
import type { AddAnswer, AddOutcome } from '../../../api/registration/types';

const PLA: SendPick = { code: 'PLA', addValue: '169301' };
const WGD: SendPick = { code: 'EBC-WGD', addValue: '167349:5' };

/** IS runs 100 ms behind the phone (measured 8 Dec). */
const OFFSET = -100;
const isNow = () => Date.now() + OFFSET;

function answer(outcomes: Record<string, AddOutcome>): AddAnswer {
  return { kind: 'answer', outcomes };
}

/** A post that answers after `latency` ms with what `reply(n, picks)` says. */
function fakePost(latency: number, reply: (n: number, picks: SendPick[]) => AddAnswer | 'network') {
  const calls: Array<{ at: number; codes: string[] }> = [];
  const post = vi.fn(
    (picks: SendPick[]) =>
      new Promise<AddAnswer>((resolve, reject) => {
        const n = calls.length;
        calls.push({ at: isNow(), codes: picks.map((p) => p.code) });
        setTimeout(() => {
          const r = reply(n, picks);
          if (r === 'network') reject(new TypeError('Failed to fetch'));
          else resolve(r);
        }, latency);
      })
  );
  return { post, calls };
}

const notYetAll = (_n: number, picks: SendPick[]) =>
  answer(
    Object.fromEntries(picks.map((p) => [p.code, { kind: 'notYet', at: '09.12.2026 02:45' }]))
  );

describe('runSend', () => {
  let opening: number;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-09T01:44:50Z'));
    opening = isNow() + 10_000;
  });
  afterEach(() => vi.useRealTimers());

  it('fires at the opening second on IS clock, not before', async () => {
    const { post, calls } = fakePost(50, () => answer({ PLA: { kind: 'done' } }));
    const run = runSend([PLA], opening, { now: isNow, post });
    await vi.advanceTimersByTimeAsync(9_999);
    expect(post).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(calls[0]?.at).toBe(opening);
    await vi.advanceTimersByTimeAsync(100);
    expect(await run.done).toEqual({ kind: 'finished', results: { PLA: { kind: 'done' } } });
  });

  it('a new try every 0.4 s, never more than 3 in flight', async () => {
    const { calls, post } = fakePost(1_000, notYetAll);
    runSend([PLA], opening, { now: isNow, post });
    await vi.advanceTimersByTimeAsync(10_000 + 1_300);
    // 0, 0.4, 0.8 in flight; the 1.2 s tick finds the first one back.
    expect(calls.map((c) => c.at - opening)).toEqual([0, 400, 800, 1_200]);
  });

  it('stops trying after 5 s and leaves the pick unsent with IS "not yet" time', async () => {
    const { calls, post } = fakePost(100, notYetAll);
    const run = runSend([PLA], opening, { now: isNow, post });
    await vi.advanceTimersByTimeAsync(10_000 + 8_000);
    expect(calls.map((c) => c.at - opening)).toEqual(
      Array.from({ length: 13 }, (_, i) => i * SEND.cadenceMs)
    );
    expect(await run.done).toEqual({
      kind: 'finished',
      results: { PLA: { kind: 'unsent', notYetAt: '09.12.2026 02:45' } },
    });
  });

  it('a refusal is never retried; only the rest is resent', async () => {
    const { calls, post } = fakePost(100, (n, picks) =>
      n === 0
        ? answer({
            PLA: { kind: 'refused', reason: 'Plno.' },
            'EBC-WGD': { kind: 'notYet', at: null },
          })
        : answer(Object.fromEntries(picks.map((p) => [p.code, { kind: 'done' }])))
    );
    const run = runSend([PLA, WGD], opening, { now: isNow, post });
    await vi.advanceTimersByTimeAsync(10_000 + 1_000);
    expect(calls[0]?.codes).toEqual(['PLA', 'EBC-WGD']);
    expect(calls[1]?.codes).toEqual(['EBC-WGD']);
    expect(await run.done).toEqual({
      kind: 'finished',
      results: { PLA: { kind: 'refused', reason: 'Plno.' }, 'EBC-WGD': { kind: 'done' } },
    });
  });

  it('retries a network error', async () => {
    const { calls, post } = fakePost(100, (n) =>
      n === 0 ? 'network' : answer({ PLA: { kind: 'done' } })
    );
    const run = runSend([PLA], opening, { now: isNow, post });
    await vi.advanceTimersByTimeAsync(10_000 + 1_000);
    expect(calls.length).toBe(2);
    expect((await run.done).results).toEqual({ PLA: { kind: 'done' } });
  });

  it('applies an answer that lands after the 5 s, and a late "not yet" never undoes a done', async () => {
    // Every try takes 1.2 s; only the one sent at 4.8 s gets in.
    const { post } = fakePost(1_200, (_n, picks) => {
      const sentAt = isNow() - 1_200 - opening;
      return sentAt >= 4_800 ? answer({ PLA: { kind: 'done' } }) : notYetAll(0, picks);
    });
    const run = runSend([PLA], opening, { now: isNow, post });
    await vi.advanceTimersByTimeAsync(10_000 + 7_000);
    expect(await run.done).toEqual({ kind: 'finished', results: { PLA: { kind: 'done' } } });
  });

  it('waits for a try still in flight: an answer at 7 s that got in counts, never "unsent" first', async () => {
    // IS is slow at the opening: the first POST answers only after 7 s, and it got in.
    const post = vi.fn((_picks: SendPick[]) =>
      post.mock.calls.length === 1
        ? new Promise<AddAnswer>((r) =>
            setTimeout(() => r(answer({ PLA: { kind: 'done' } })), 7_000)
          )
        : new Promise<AddAnswer>(() => {})
    );
    const run = runSend([PLA], opening, { now: isNow, post });
    let result: unknown = null;
    void run.done.then((r) => (result = r));
    await vi.advanceTimersByTimeAsync(10_000 + 6_000);
    expect(result).toBeNull();
    await vi.advanceTimersByTimeAsync(1_100);
    expect(result).toEqual({ kind: 'finished', results: { PLA: { kind: 'done' } } });
  });

  it('gives up on a request that never comes back only after SEND.settleMs past the 5 s', async () => {
    const post = vi.fn(() => new Promise<AddAnswer>(() => {}));
    const run = runSend([PLA], opening, { now: isNow, post });
    let result: unknown = null;
    void run.done.then((r) => (result = r));
    await vi.advanceTimersByTimeAsync(10_000 + SEND.budgetMs + SEND.settleMs - 500);
    expect(result).toBeNull();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(result).toEqual({
      kind: 'finished',
      results: { PLA: { kind: 'unsent', notYetAt: null } },
    });
    expect(post.mock.calls.length).toBe(SEND.maxInFlight);
  });

  it('a stale "not yet" that lands after a "done" never undoes it', async () => {
    const latencies = [2_000, 100];
    const post = vi.fn((picks: SendPick[]) => {
      const n = post.mock.calls.length - 1;
      return new Promise<AddAnswer>((r) =>
        setTimeout(
          () => r(n === 0 ? notYetAll(0, picks) : answer({ PLA: { kind: 'done' } })),
          latencies[n] ?? 100
        )
      );
    });
    const run = runSend([PLA], opening, { now: isNow, post });
    await vi.advanceTimersByTimeAsync(10_000 + 3_000);
    expect(await run.done).toEqual({ kind: 'finished', results: { PLA: { kind: 'done' } } });
  });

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

  it('stops at once when IS answers signed out', async () => {
    const { calls, post } = fakePost(100, () => ({ kind: 'signedOut' }));
    const run = runSend([PLA], opening, { now: isNow, post });
    await vi.advanceTimersByTimeAsync(10_000 + 2_000);
    expect(calls.length).toBe(1);
    expect((await run.done).kind).toBe('signedOut');
  });

  it('sends at once when the opening has already passed', async () => {
    const { calls, post } = fakePost(50, () => answer({ PLA: { kind: 'done' } }));
    runSend([PLA], opening - 60_000, { now: isNow, post });
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.length).toBe(1);
  });

  it('reports progress: attempt count and elapsed time', async () => {
    const onProgress = vi.fn();
    const { post } = fakePost(100, notYetAll);
    runSend([PLA], opening, { now: isNow, post, onProgress });
    await vi.advanceTimersByTimeAsync(10_000 + 900);
    expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ attempt: 3 }));
  });
});
