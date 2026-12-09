import { classifyAdd } from '../../api/registration/classifyAdd';
import type { RegistrationPage } from '../../api/registration/types';
import type {
  RegistrationIo,
  RegistrationState,
  RegPick,
  RegRefused,
} from '../../store/slices/registration/registrationTypes';
import { logError } from '../../utils/reportError';
import { isTime, pickOpensAt } from './opensAt';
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
}

/** A fresh read this long before an opening (Claude's call 21). */
export const PRE_READ_MS = 60_000;
/** setTimeout's ceiling; a later opening is re-armed when it fires. */
const MAX_WAIT_MS = 6 * 60 * 60_000;

let armTimer: ReturnType<typeof setTimeout> | undefined;
let running: SendRun | null = null;
/** Phone time of the last pre-send read; null once a send has used it. */
let preReadAt: number | null = null;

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
  if (wait > PRE_READ_MS) {
    armTimer = setTimeout(
      () => armRegistrationSender(host),
      Math.min(wait - PRE_READ_MS, MAX_WAIT_MS)
    );
    return;
  }
  // A fresh read a minute before (predane_obdobi, the clock), never awaited:
  // a slow IS must not hold the send. When it lands it re-arms with its clock.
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

/** Picks that can be sent, with when: not the ones the last send left unsent (Claude's call 2). */
function duePicks(s: RegistrationState): { p: RegPick; at: number }[] {
  const now = isClock(s.clockOffset);
  return s.picks
    .filter((p) => !s.send.unsent.includes(p.code))
    .map((p) => ({ p, at: pickOpensAt(p, s.page?.windows ?? [], now) }))
    .filter((x): x is { p: RegPick; at: number } => x.at !== null);
}

function fireDue(host: SenderHost, next: number): void {
  if (running) return;
  const batch = duePicks(host.state())
    .filter((d) => d.at <= next)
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
  host.patch({ send: { ...start.send, phase: 'sending', attempt: 0, startedAt: null, codes } });
  running = runSend(
    batch.map((p) => ({ code: p.code, addValue: p.addValue })),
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
            startedAt: send.startedAt ?? isClock(host.state().clockOffset),
          },
        });
      },
    }
  );
  void running.done
    .then((result) => {
      const s = host.state();
      const now = isClock(s.clockOffset);
      const refused: RegRefused[] = [];
      const unsent: string[] = s.send.unsent.filter((c) => s.picks.some((p) => p.code === c));
      const picks: RegPick[] = [];
      for (const p of s.picks) {
        const r = result.results[p.code];
        if (!r || r.kind === 'done') {
          if (!r) picks.push(p);
        } else if (r.kind === 'refused')
          refused.push({ code: p.code, name: p.name, reason: r.reason });
        else {
          const later = r.notYetAt ? isTime(r.notYetAt) : null;
          // IS named a later opening than we fired at: wait for it instead.
          if (later !== null && later > now + SEND.budgetMs)
            picks.push({ ...p, openAt: r.notYetAt });
          else {
            picks.push(p);
            if (!unsent.includes(p.code)) unsent.push(p.code);
          }
        }
      }
      const prev = s.page;
      host.patch({
        picks,
        refused: [...s.refused.filter((x) => !refused.some((r) => r.code === x.code)), ...refused],
        send: {
          phase: unsent.length > 0 ? 'unsent' : 'idle',
          attempt: s.send.attempt,
          startedAt: null,
          codes: [],
          unsent,
        },
        // The add answer has no window tables: keep the ones already read.
        ...(lastPage
          ? {
              page: {
                ...lastPage,
                windows: lastPage.windows.length ? lastPage.windows : (prev?.windows ?? []),
                predaneObdobi: lastPage.predaneObdobi || (prev?.predaneObdobi ?? ''),
              },
            }
          : {}),
      });
      host.persistPicks(picks);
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
}
