/** The last 15 minutes before an opening: the screen stays on (decision 13). */
export const LAST_MINUTES_MS = 15 * 60_000;

/** The stepper's steps that have a screen; Rozvrh (January) is a future phase only. */
export type RegPhase = 'choose' | 'wait' | 'send' | 'queue';

/** The student's own word on the phase: Hotovo (`done`) or Upravit výběr (`editing`). */
export type RegChoice = 'done' | 'editing' | null;

export interface PhaseInput {
  sending: boolean;
  /** The last send ran out of its 5 s with picks still out (3d). */
  unsent: boolean;
  /** Picks IS refused in this run (memory only). */
  refused: number;
  /** Subjects IS added in this run's send (memory only). */
  added: number;
  /** Waiting picks whose window is open now: the scheduler sends them at its next tick. */
  due: number;
  /** The next waiting pick's opening still ahead, on IS's clock; null when none. */
  nextPickAt: number | null;
  now: number;
  /** Requirement groups due now still missing something; null while unknown. */
  missing: number | null;
  choice: RegChoice;
  /** When the student pressed Upravit výběr, on IS's clock; null otherwise. */
  editingSince?: number | null;
  /** Rows in IS's arch. */
  arch: number;
  /** Of those, the ones the student put there (not IS's compulsory ones). */
  archChosen: number;
  /** The student's own faculty's window is open (or, faculty unknown, any window). */
  opened: boolean;
}

export interface PhaseView {
  phase: RegPhase;
  /** The next send is under 15 minutes away (P2b; the screen is held). */
  lastMinutes: boolean;
}

/**
 * Which step of the stepper Registrace is on (Dominik 2026-12-10, mockup P1–P4),
 * from state that already exists. Výběr → Čekání needs either nothing missing or
 * the student's Hotovo (rule 5: a missing requirement warns, never blocks).
 * V pořadí is read from the arch, not from the send's result: the result lives
 * in memory and is gone after a restart.
 */
export function registrationPhase(s: PhaseInput): PhaseView {
  const lastMinutes = s.nextPickAt !== null && s.nextPickAt - s.now <= LAST_MINUTES_MS;
  const view = (phase: RegPhase): PhaseView => ({ phase, lastMinutes });

  if (s.sending) return view('send');
  if (s.nextPickAt !== null) {
    // An edit counts in the last 15 minutes only if it began in them: one
    // left open from earlier must not keep the countdown away (P2b).
    const lateEdit = (s.editingSince ?? -Infinity) >= s.nextPickAt - LAST_MINUTES_MS;
    if (s.choice === 'editing' && (!lastMinutes || lateEdit)) return view('choose');
    // The countdown wins over an earlier result: the next send is coming.
    if (lastMinutes) return view('wait');
  }
  // A refusal stays on Odeslání: its result (P3b) lists it with what is still missing.
  if (s.unsent || s.refused > 0) return view('send');
  if (s.nextPickAt !== null) {
    return view(s.choice === 'done' || s.missing === 0 ? 'wait' : 'choose');
  }
  // Due now, not yet in flight: the scheduler sends them at its next tick. A
  // pick whose window has closed is not due: it waits on Výběr to be removed.
  if (s.due > 0) return view('send');
  // Upravit výběr after the opening (rule 11): what is added goes out at once.
  if (s.choice === 'editing') return view('choose');
  // Hotovo with something missing warns, never blocks (rule 5).
  if (s.choice === 'done' && s.opened && s.arch > 0) return view('queue');
  if (s.missing !== null && s.missing > 0) return view('choose');
  if (s.missing === null) return view(s.opened && s.archChosen > 0 ? 'queue' : 'choose');
  if (s.arch > 0 && (s.archChosen > 0 || s.added > 0 || s.opened)) return view('queue');
  return view('choose');
}
