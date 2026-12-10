import { classifyAdd } from '../../api/registration/classifyAdd';
import type { RegistrationPage } from '../../api/registration/types';
import type {
  RegistrationIo,
  RegistrationState,
  RegPick,
} from '../../store/slices/registration/registrationTypes';
import { logError } from '../../utils/reportError';
import { duePicks } from './duePicks';
import { sendOutcome } from './sendOutcome';
import { isLateSend, sendOutcomeSignals, type SendOutcomeSignal } from './sendSignals';
import { runSend, SEND, type SendRun } from './sendScheduler';

/**
 * Owns the one timer that sends waiting picks while reIS is open (decision 5),
 * on any tab: the Registrace screen only adds the wake lock. The scheduler
 * itself is pure (sendScheduler.ts); this decides WHEN and applies results.
 */
export interface SenderHost {
  state: () => RegistrationState;
  io: () => RegistrationIo;
  patch: (p: Partial<RegistrationState>) => void;
  /** A fresh GET of registrace.pl (predane_obdobi, the clock, the session). */
  reload: () => Promise<void>;
  persistPicks: (picks: RegPick[]) => void;
  /**
   * Once per send, not per subject: the `registration_send` counter (decision
   * 16), and whether it went late (`registration_send_late`).
   */
  onSend?: (o: { late: boolean }) => void;
  /** Once per finished send: how it ended, as counter labels (spec 2026-12-10). */
  onOutcome?: (signals: SendOutcomeSignal[]) => void;
}

/** A fresh read this long before an opening (Claude's call 21). */
export const PRE_READ_MS = 60_000;
/** The session check as the last 15 minutes begin (the screen hold starts then too). */
export const CHECK_MS = 15 * 60_000;
/** setTimeout's ceiling; a later opening is re-armed when it fires. */
const MAX_WAIT_MS = 6 * 60 * 60_000;

let armTimer: ReturnType<typeof setTimeout> | undefined;
let running: SendRun | null = null;
/** Phone time of the last pre-send read; null once a send has used it. */
let preReadAt: number | null = null;
/** The opening the 15-minute session check was made for. */
let checkedFor: number | null = null;

export function isClock(offset: number): number {
  return Date.now() + offset;
}

export function armRegistrationSender(host: SenderHost): void {
  clearTimeout(armTimer);
  const s = host.state();
  if (running || !s.page || s.picks.length === 0) return;
  const due = duePicks(s);
  if (due.length === 0) return;
  const now = isClock(s.clockOffset);
  const next = Math.min(...due.map((d) => d.at));
  const wait = next - now;
  if (wait > CHECK_MS) {
    armTimer = setTimeout(
      () => armRegistrationSender(host),
      Math.min(wait - CHECK_MS, MAX_WAIT_MS)
    );
    return;
  }
  // The session, checked when the last 15 minutes begin: an expired login at
  // night must show while the student can still sign in, not at the opening.
  if (wait > PRE_READ_MS + LEAD_MS) {
    if (checkedFor !== next) {
      checkedFor = next;
      void host.reload().catch(() => undefined);
    }
    armTimer = setTimeout(() => armRegistrationSender(host), wait - PRE_READ_MS);
    return;
  }
  // A fresh read a minute before (predane_obdobi, the clock, the session again),
  // never awaited: a slow IS must not hold the send. It re-arms with its clock.
  if (
    wait > LEAD_MS &&
    (preReadAt === null || Date.now() - preReadAt > PRE_READ_MS + SEND.budgetMs)
  ) {
    preReadAt = Date.now();
    void host
      .reload()
      .catch(() => undefined)
      .finally(() => armRegistrationSender(host));
  }
  // The batch is taken when the timer fires, not now: a pick removed in the
  // last minute is not sent, and "Odesílám" starts at the opening.
  armTimer = setTimeout(() => fireDue(host, next), Math.max(0, wait - LEAD_MS));
}

function fireDue(host: SenderHost, next: number): void {
  if (running) return;
  const s = host.state();
  // An open window's time is "now", recomputed later than `next` was taken.
  const until = Math.max(next, isClock(s.clockOffset));
  const batch = duePicks(s)
    .filter((d) => d.at <= until)
    .map((d) => d.p);
  if (batch.length === 0) return armRegistrationSender(host);
  fire(host, batch, next);
}

/** The timer wakes this much before the opening; runSend waits out the rest on IS's clock. */
const LEAD_MS = 250;

function fire(host: SenderHost, batch: RegPick[], at: number): void {
  const start = host.state();
  const codes = batch.map((p) => p.code);
  let lastPage: RegistrationPage | null = null;
  host.patch({
    send: { ...start.send, phase: 'sending', attempt: 0, startedAt: null, codes, done: [] },
  });
  host.onSend?.({
    late: isLateSend(batch, start.page?.windows ?? [], isClock(start.clockOffset)),
  });
  running = runSend(
    batch.map((p) => ({
      code: p.code,
      addValue: p.addValue,
      // Waits for its lead only when the lead goes in the same send.
      ...(p.after && codes.includes(p.after) ? { after: p.after } : {}),
    })),
    at,
    {
      now: () => isClock(host.state().clockOffset),
      post: async (picks) => {
        const s = host.state();
        // A pick removed while the send runs is not sent again.
        const still = picks.filter((p) => s.picks.some((x) => x.code === p.code));
        const gone = picks.filter((p) => !still.includes(p));
        const goneDone = Object.fromEntries(gone.map((p) => [p.code, { kind: 'done' as const }]));
        if (still.length === 0) return { kind: 'answer', outcomes: goneDone };
        const page = await host.io().add(
          { studium: s.studium ?? start.studium ?? '', predaneObdobi: s.page?.predaneObdobi ?? '' },
          still.map((p) => p.addValue)
        );
        if (page.arch) lastPage = page;
        const answer = classifyAdd(
          page,
          still.map((p) => p.code)
        );
        // No arch table: an IS error page under load as often as a sign-out (the
        // transport reports a real one). Count it as "not yet" and try again.
        if (answer.kind === 'signedOut')
          return {
            kind: 'answer',
            outcomes: Object.fromEntries(
              still.map((p) => [p.code, { kind: 'notYet' as const, at: null }])
            ),
          };
        return { kind: 'answer', outcomes: { ...answer.outcomes, ...goneDone } };
      },
      onProgress: (p) => {
        const send = host.state().send;
        if (send.phase !== 'sending') return;
        host.patch({
          send: {
            ...send,
            attempt: p.attempt,
            // Only grows during a send: what IS took stays taken.
            done: [
              ...new Set([
                ...(send.done ?? []),
                ...Object.keys(p.settled).filter((c) => p.settled[c]?.kind === 'done'),
              ]),
            ],
            startedAt: send.startedAt ?? isClock(host.state().clockOffset),
          },
        });
      },
    }
  );
  void running.done
    .then((result) => {
      const before = host.state();
      const update = sendOutcome(before, result, lastPage);
      host.patch(update);
      host.onOutcome?.(sendOutcomeSignals(before, result, update));
      host.persistPicks(update.picks);
      // Up to three answers can land out of order: read the arch once more
      // so Zaregistrované shows what IS really holds.
      void host.reload().catch(() => undefined);
    })
    .catch((e) => logError('Registration.send', e))
    .finally(() => {
      running = null;
      preReadAt = null;
      armRegistrationSender(host);
    });
}

/** For tests and sign-out: forget every timer. */
export function resetRegistrationSender(): void {
  clearTimeout(armTimer);
  running?.cancel();
  running = null;
  preReadAt = null;
  checkedFor = null;
}
