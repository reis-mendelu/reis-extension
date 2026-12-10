import type { RegistrationPage } from '../../api/registration/types';
import type {
  RegistrationSendState,
  RegistrationState,
  RegPick,
  RegRefused,
} from '../../store/slices/registration/registrationTypes';
import { isTime } from './opensAt';
import { SEND, type SendResult } from './sendScheduler';

/**
 * What a finished send changes: done picks leave (and are named in "Přidáno"),
 * refused ones move to "Nepřidáno", a pick IS gave a later time for waits for
 * it, and the rest stay as unsent for Zkusit znovu (Claude's call 2).
 */
export function sendOutcome(
  s: RegistrationState,
  result: SendResult,
  lastPage: RegistrationPage | null
): Pick<
  RegistrationState,
  'picks' | 'added' | 'refused' | 'send' | 'choice' | 'choiceAt' | 'sentAt'
> & {
  page?: RegistrationPage;
} {
  const now = Date.now() + s.clockOffset; // IS's clock
  const refused: RegRefused[] = [];
  const added: string[] = [];
  const unsent: string[] = s.send.unsent.filter((c) => s.picks.some((p) => p.code === c));
  const picks: RegPick[] = [];
  for (const p of s.picks) {
    const r = result.results[p.code];
    if (!r) picks.push(p);
    else if (r.kind === 'done') added.push(p.name);
    else if (r.kind === 'refused') refused.push({ code: p.code, name: p.name, reason: r.reason });
    else {
      const later = r.notYetAt ? isTime(r.notYetAt) : null;
      // IS named a later opening than we fired at: wait for it instead.
      if (later !== null && later > now + SEND.budgetMs) picks.push({ ...p, openAt: r.notYetAt });
      else {
        // Its wait starts again: a retry later is not a late send (sendSignals.ts).
        picks.push({ ...p, waitingSince: now });
        if (!unsent.includes(p.code)) unsent.push(p.code);
      }
    }
  }
  const prev = s.page;
  return {
    picks,
    added,
    // A finished send ends the student's Hotovo: what is left is judged again (review #872).
    choice: null,
    choiceAt: null,
    sentAt: now,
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
  };
}

/** A pick added or removed is no longer "left unsent": it may fire again. */
export function dropUnsent(send: RegistrationSendState, code: string): RegistrationSendState {
  const unsent = send.unsent.filter((c) => c !== code);
  const phase = send.phase === 'unsent' && unsent.length === 0 ? 'idle' : send.phase;
  return { ...send, unsent, phase };
}
