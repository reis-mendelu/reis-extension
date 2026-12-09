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
  // After a send that got nothing in, only Zkusit znovu or opening Registrace
  // sends again (Claude's call 2): no loop of 5 s bursts.
  if (s.send.phase === 'unsent') return;
  const now = isClock(s.clockOffset);
  const due = s.picks
    .map((p) => ({ p, at: pickOpensAt(p, s.page!.windows, now) }))
    .filter((x): x is { p: RegPick; at: number } => x.at !== null);
  if (due.length === 0) return;
  const next = Math.min(...due.map((d) => d.at));
  const wait = next - now;
  if (wait > PRE_READ_MS) {
    armTimer = setTimeout(
      () => armRegistrationSender(host),
      Math.min(wait - PRE_READ_MS, MAX_WAIT_MS)
    );
    return;
  }
  if (preReadAt === null || Date.now() - preReadAt > PRE_READ_MS + SEND.budgetMs) {
    preReadAt = Date.now();
    void host.reload().finally(() => armRegistrationSender(host));
    return;
  }
  const batch = due.filter((d) => d.at <= next).map((d) => d.p);
  fire(host, batch, next);
}

function fire(host: SenderHost, batch: RegPick[], at: number): void {
  const start = host.state();
  const codes = batch.map((p) => p.code);
  let lastPage: RegistrationPage | null = null;
  host.patch({ send: { phase: 'sending', attempt: 0, startedAt: null, codes } });
  running = runSend(
    batch.map((p) => ({ code: p.code, addValue: p.addValue })),
    at,
    {
      now: () => isClock(host.state().clockOffset),
      post: async (picks) => {
        const s = host.state();
        const page = await host.io().add(
          { studium: s.studium ?? start.studium ?? '', predaneObdobi: s.page?.predaneObdobi ?? '' },
          picks.map((p) => p.addValue)
        );
        if (page.arch) lastPage = page;
        return classifyAdd(
          page,
          picks.map((p) => p.code)
        );
      },
      onProgress: (p) => {
        const send = host.state().send;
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
      let unsent = false;
      const picks: RegPick[] = [];
      for (const p of s.picks) {
        const r = result.results[p.code];
        if (!r) picks.push(p);
        else if (r.kind === 'refused')
          refused.push({ code: p.code, name: p.name, reason: r.reason });
        else if (r.kind === 'unsent') {
          const later = r.notYetAt ? isTime(r.notYetAt) : null;
          // IS named a later opening than we fired at: wait for it instead.
          if (later !== null && later > now + SEND.budgetMs)
            picks.push({ ...p, openAt: r.notYetAt });
          else {
            picks.push(p);
            unsent = true;
          }
        }
      }
      host.patch({
        picks,
        refused: [...s.refused.filter((x) => !refused.some((r) => r.code === x.code)), ...refused],
        send: {
          phase: unsent ? 'unsent' : 'idle',
          attempt: s.send.attempt,
          startedAt: null,
          codes: [],
        },
        ...(lastPage ? { page: lastPage } : {}),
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
