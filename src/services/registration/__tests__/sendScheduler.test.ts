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

  it('finishes at 5 s plus the grace even when a request never comes back', async () => {
    const post = vi.fn(() => new Promise<AddAnswer>(() => {}));
    const run = runSend([PLA], opening, { now: isNow, post });
    let result: unknown = null;
    void run.done.then((r) => (result = r));
    await vi.advanceTimersByTimeAsync(10_000 + SEND.budgetMs + SEND.graceMs + 400);
    expect(result).toEqual({
      kind: 'finished',
      results: { PLA: { kind: 'unsent', notYetAt: null } },
    });
    expect(post.mock.calls.length).toBe(SEND.maxInFlight);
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
