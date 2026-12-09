import type { AddAnswer } from '../../api/registration/types';

/**
 * Decision 6: fire at the opening on IS's clock, a new try every 0.4 s, at most
 * 3 in flight, no new try after 5 s. Only "not yet" and network errors are
 * retried (anti-goal: retrying a refusal). Each try resends only the picks not
 * yet settled, all in one POST (Claude's call 3).
 *
 * Pure: the clock, the POST and the timers are injected, so it runs the same
 * under fake timers as on the phone.
 */
export const SEND = { cadenceMs: 400, maxInFlight: 3, budgetMs: 5_000, graceMs: 1_500 } as const;
// graceMs: how long after the 5 s an answer still in flight is waited for. A
// request with no timeout (the native HTTP has none) must not hold the send open.

export interface SendPick {
  code: string;
  addValue: string;
}

export type PickResult =
  | { kind: 'done' }
  | { kind: 'refused'; reason: string }
  /** Still not in the arch when the 5 s ran out; IS's "od …" time when it gave one. */
  | { kind: 'unsent'; notYetAt: string | null };

export interface SendResult {
  kind: 'finished' | 'signedOut';
  results: Record<string, PickResult>;
}

export interface SendProgress {
  attempt: number;
  inFlight: number;
  elapsedMs: number;
  settled: Record<string, PickResult>;
}

export interface SendDeps {
  /** IS's clock, in ms. */
  now: () => number;
  post: (picks: SendPick[]) => Promise<AddAnswer>;
  onProgress?: (p: SendProgress) => void;
}

export interface SendRun {
  done: Promise<SendResult>;
  cancel: () => void;
}

export function runSend(picks: SendPick[], fireAt: number, deps: SendDeps): SendRun {
  const settled: Record<string, PickResult> = {};
  const notYetAt: Record<string, string | null> = {};
  let attempt = 0;
  let inFlight = 0;
  let start = 0;
  let finished = false;
  let signedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let resolveDone!: (r: SendResult) => void;
  const done = new Promise<SendResult>((r) => (resolveDone = r));

  const pending = () => picks.filter((p) => !settled[p.code]);
  const elapsed = () => deps.now() - start;
  const report = () =>
    deps.onProgress?.({ attempt, inFlight, elapsedMs: elapsed(), settled: { ...settled } });

  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    const results: Record<string, PickResult> = { ...settled };
    for (const p of pending())
      results[p.code] = { kind: 'unsent', notYetAt: notYetAt[p.code] ?? null };
    resolveDone({ kind: signedOut ? 'signedOut' : 'finished', results });
  };

  const maybeFinish = () => {
    if (finished) return;
    if (signedOut || pending().length === 0) finish();
    else if (elapsed() >= SEND.budgetMs && inFlight === 0) finish();
  };

  const apply = (answer: AddAnswer) => {
    if (answer.kind === 'signedOut') {
      signedOut = true;
      return;
    }
    for (const [code, outcome] of Object.entries(answer.outcomes)) {
      // Monotonic: the first final answer stands; a stale "not yet" never undoes it.
      if (settled[code]) continue;
      if (outcome.kind === 'done') settled[code] = { kind: 'done' };
      else if (outcome.kind === 'refused')
        settled[code] = { kind: 'refused', reason: outcome.reason };
      else if (outcome.at) notYetAt[code] = outcome.at;
    }
  };

  const launch = () => {
    const batch = pending();
    attempt += 1;
    inFlight += 1;
    report();
    deps
      .post(batch)
      .then(apply, () => undefined /* network: retried by the next tick */)
      .finally(() => {
        inFlight -= 1;
        report();
        maybeFinish();
      });
  };

  const tick = () => {
    if (finished) return;
    if (elapsed() >= SEND.budgetMs) {
      maybeFinish();
      if (!finished) timer = setTimeout(finish, SEND.graceMs);
      return;
    }
    if (inFlight < SEND.maxInFlight && pending().length > 0) launch();
    timer = setTimeout(tick, SEND.cadenceMs);
  };

  const begin = () => {
    start = deps.now();
    tick();
  };

  if (picks.length === 0) finish();
  else timer = setTimeout(begin, Math.max(0, fireAt - deps.now()));

  return {
    done,
    cancel: () => {
      clearTimeout(timer);
      finish();
    },
  };
}
