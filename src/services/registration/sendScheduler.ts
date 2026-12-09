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
export const SEND = { cadenceMs: 400, maxInFlight: 3, budgetMs: 5_000, settleMs: 30_000 } as const;
// The 5 s stops new tries only. A try already sent still counts until it
// answers: at the opening IS is slow, and the POST sent at 0.4 s may be the one
// that got in, answering at 7 s. settleMs is the backstop for one that never
// answers (the native HTTP has no timeout of its own).

export interface SendPick {
  code: string;
  addValue: string;
  /** A companion (the sport's credit): sent only once this code got in, right after it. */
  after?: string;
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
  /** IS time each lead got in: its companion gets its own 5 s from then. */
  const doneAt: Record<string, number> = {};
  /** Codes sent at least once: only a companion's first try skips the cadence. */
  const tried = new Set<string>();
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

  /** What a new try would send now. */
  const ready = () =>
    pending().filter((p) => {
      if (!p.after) return elapsed() < SEND.budgetMs;
      const at = doneAt[p.after];
      return at !== undefined && deps.now() - at < SEND.budgetMs;
    });

  /**
   * When the run gives up on answers still out: the 5 s plus the backstop, or
   * later for a companion whose lead got in late (its own 5 s run from then).
   */
  const deadline = () =>
    Math.max(
      SEND.budgetMs,
      ...picks
        .filter((p) => p.after && !settled[p.code] && doneAt[p.after] !== undefined)
        .map((p) => doneAt[p.after!]! - start + SEND.budgetMs)
    ) + SEND.settleMs;

  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    const results: Record<string, PickResult> = { ...settled };
    for (const p of pending()) {
      const lead = p.after ? settled[p.after] : undefined;
      // An untried companion follows its lead: to a later opening IS named, or unsent.
      const own = notYetAt[p.code] ?? (p.after && !tried.has(p.code) ? notYetAt[p.after] : null);
      results[p.code] = lead?.kind === 'refused' ? lead : { kind: 'unsent', notYetAt: own ?? null };
    }
    resolveDone({ kind: signedOut ? 'signedOut' : 'finished', results });
  };

  // Nothing in flight and nothing left to try: no answer can change anything.
  const maybeFinish = () => {
    if (finished) return;
    if (signedOut || pending().length === 0) finish();
    else if (inFlight === 0 && ready().length === 0) finish();
  };

  const apply = (answer: AddAnswer) => {
    if (answer.kind === 'signedOut') {
      signedOut = true;
      return;
    }
    for (const [code, outcome] of Object.entries(answer.outcomes)) {
      // Monotonic: the first final answer stands; a stale "not yet" never undoes it.
      if (settled[code]) continue;
      if (outcome.kind === 'done') {
        settled[code] = { kind: 'done' };
        doneAt[code] = deps.now();
      } else if (outcome.kind === 'refused')
        settled[code] = { kind: 'refused', reason: outcome.reason };
      else if (outcome.at) notYetAt[code] = outcome.at;
    }
  };

  const launch = (batch: SendPick[]) => {
    attempt += 1;
    inFlight += 1;
    for (const p of batch) tried.add(p.code);
    report();
    deps
      .post(batch)
      .then(apply, () => undefined /* network: retried by the next tick */)
      .finally(() => {
        inFlight -= 1;
        report();
        // A companion whose lead just got in goes now; its retries keep the cadence.
        const companions = ready().filter((p) => p.after && !tried.has(p.code));
        if (!finished && !signedOut && companions.length > 0 && inFlight < SEND.maxInFlight)
          launch(companions);
        maybeFinish();
      });
  };

  const tick = () => {
    if (finished) return;
    if (elapsed() >= deadline()) return finish();
    const batch = ready();
    if (batch.length > 0 && inFlight < SEND.maxInFlight) launch(batch);
    maybeFinish();
    if (!finished) timer = setTimeout(tick, SEND.cadenceMs);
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
