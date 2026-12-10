import { vi } from 'vitest';
import type { SendPick } from '../sendScheduler';
import type { AddAnswer, AddOutcome } from '../../../api/registration/types';

export const PLA: SendPick = { code: 'PLA', addValue: '169301' };
export const WGD: SendPick = { code: 'EBC-WGD', addValue: '167349:5' };

/** IS runs 100 ms behind the phone (measured 8 Dec). */
export const OFFSET = -100;
export const isNow = () => Date.now() + OFFSET;

export function answer(outcomes: Record<string, AddOutcome>): AddAnswer {
  return { kind: 'answer', outcomes };
}

/** A post that answers after `latency` ms with what `reply(n, picks)` says. */
export function fakePost(
  latency: number,
  reply: (n: number, picks: SendPick[]) => AddAnswer | 'network'
) {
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

export const notYetAll = (_n: number, picks: SendPick[]) =>
  answer(
    Object.fromEntries(picks.map((p) => [p.code, { kind: 'notYet', at: '09.12.2026 02:45' }]))
  );
