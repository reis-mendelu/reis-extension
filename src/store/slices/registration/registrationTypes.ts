import type { PlanGroups, RegSubject, RegistrationPage } from '../../../api/registration/types';
import type { RegistrationContext, Timed } from '../../../api/registration/registration';
import type { ArchRow } from '../../../api/registration/types';
import type { ExemptionForm } from '../../../api/registration/exemption';
import type { ExemptionAnswer } from '../../../api/registration/exemptionWrite';
import type { RegChoice } from '../../../services/registration/registrationPhase';

/** A subject waiting in "Čeká na odeslání". Lives on the device (Claude's call 6). */
export interface RegPick extends RegSubject {
  /** IS's own "bude jej možné přidat od …", once IS has said it; beats the window table. */
  openAt: string | null;
  /** The study it was picked in; picks never cross to another study. */
  studium?: string;
  /** The period it was picked for (IS's "LS 2026/2027"); a later period's read drops it, so it is never sent then. */
  period?: string;
  /** A companion (the sport's credit, decision 22): sent right after this code got in, never alone. */
  after?: string;
  /**
   * IS-clock ms since the pick waits: when it was picked, or when a send left
   * it unanswered. Only tells a late send from one that went at once
   * (`registration_send_late`, sendSignals.ts); never leaves the device.
   */
  waitingSince?: number;
}

/** A pick IS refused: shown as "Nepřidáno" with IS's reason until dismissed. */
export interface RegRefused {
  code: string;
  name: string;
  reason: string;
}

export type SendPhase = 'idle' | 'sending' | 'unsent';

export interface RegistrationSendState {
  phase: SendPhase;
  attempt: number;
  /** IS-clock ms of the first try, while sending. */
  startedAt: number | null;
  /** Codes in the send under way. */
  codes: string[];
  /** Codes the last send could not get in: they wait for Zkusit znovu or for
   *  Registrace to be opened (Claude's call 2); other picks still fire. */
  unsent: string[];
  /** Codes IS has already taken in the send under way (P3a's "v IS" rows). */
  done?: string[];
}

/** Everything that talks to IS, injectable so tests and the dev webapp never reach it. */
export interface RegistrationIo {
  studium: () => Promise<string | null>;
  loadPage: (studium: string) => Promise<Timed<RegistrationPage>>;
  loadPlan: (ctx: RegistrationContext) => Promise<{ plan: PlanGroups; page: RegistrationPage }>;
  search: (
    ctx: RegistrationContext,
    text: string
  ) => Promise<{ results: RegSubject[]; page: RegistrationPage }>;
  add: (ctx: RegistrationContext, addValues: string[]) => Promise<RegistrationPage>;
  remove: (ctx: RegistrationContext, rowIds: string[]) => Promise<RegistrationPage>;
  /** The žádost o výjimku form behind an arch row's link (GET). */
  exemptionForm: (href: string) => Promise<ExemptionForm | null>;
  exemptionSend: (form: ExemptionForm, reason: string) => Promise<ExemptionAnswer>;
  /** The subject's garant from its syllabus, for the sheet's one line. */
  garant: (subjectId: string) => Promise<string | null>;
}

/** The žádost o výjimku sheet (mockup 10b). Its state after sending is IS's (decision 4). */
export interface ExemptionDraft {
  /** One per opening: an answer for an earlier opening never lands on this one. */
  id: number;
  code: string;
  name: string;
  /** unknown: the read after the POST failed, so it stays locked (no second e-mail). */
  phase: 'loading' | 'ready' | 'unavailable' | 'sending' | 'notConfirmed' | 'failed' | 'unknown';
  form: ExemptionForm | null;
  garant: string | null;
  /** IS's red message when it handed the form back. */
  message: string;
  /** What the student wrote; null is the prefilled request. Here so Back keeps it. */
  text: string | null;
}

/**
 * A žádost sent in this run: memory only, never stored (decision 4). `at` is
 * the last read begun when IS answered the POST (Infinity while it is out, and
 * once IS listed it); only a read begun after that settles it (`settleLocks`).
 */
export interface ExemptionLock {
  code: string;
  at: number;
  /** IS listed the žádost on a read after the POST. */
  confirmed?: boolean;
}

export interface RegistrationState {
  page: RegistrationPage | null;
  fetchedAt: number | null;
  loading: boolean;
  error: boolean;
  studium: string | null;
  plan: PlanGroups | null;
  planLoading: boolean;
  searchQuery: string;
  searchResults: RegSubject[] | null;
  searchLoading: boolean;
  picks: RegPick[];
  picksLoaded: boolean;
  refused: RegRefused[];
  /** Names IS added in the last send: the result says what got in, not only what did not. */
  added: string[];
  /** When the last send finished, on IS's clock (P3b: "Odesláno ve 2:45:01"); memory only. */
  sentAt: number | null;
  send: RegistrationSendState;
  /** IS clock minus the phone's, in ms; 0 unless the phone is clearly off. */
  clockOffset: number;
  /** IS sent no Date header: the send fires on the phone's own clock. */
  clockFromPhone: boolean;
  /** The last read found the IS session expired: nothing can be sent until sign-in. */
  sessionLost: boolean;
  /** An arch row being removed, for the button's busy state. */
  removing: string | null;
  exemption: ExemptionDraft | null;
  exemptionSent: ExemptionLock[];
  /** The order number of the read behind `page` (`exemptionLocks.ts`). */
  readSeq: number | null;
  /** Hotovo / Upravit výběr, for the stepper (`registrationPhase.ts`). Memory only. */
  choice: RegChoice;
  /** When `choice` was set, on IS's clock (memory only). */
  choiceAt: number | null;
}

export interface RegistrationSlice {
  registration: RegistrationState;
  registrationIo: RegistrationIo;
  /** The daily read (boot) or a fresh one (`force`, when Registrace opens). */
  loadRegistration: (opts?: { force?: boolean }) => Promise<void>;
  openRegistration: () => void;
  /** A requirement group's screen by its index in IS's plan; no index: Navíc (search). */
  openRegistrationAdd: (group?: number) => void;
  loadRegistrationPlan: () => Promise<void>;
  searchRegistrationSubjects: (text: string) => Promise<void>;
  /**
   * Waits a subject in "Čeká na odeslání". A `companion` (the sport's credit,
   * decision 22) waits with it and is sent right after it got in; removing the
   * subject removes its companion.
   */
  addRegistrationPick: (subject: RegSubject, opts?: { companion?: RegSubject }) => void;
  removeRegistrationPick: (code: string) => void;
  dismissRegistrationRefused: (code: string) => void;
  removeFromRegistrationArch: (rowId: string) => Promise<boolean>;
  retryRegistrationSend: () => void;
  patchRegistration: (patch: Partial<RegistrationState>) => void;
  openExemption: (row: ArchRow) => Promise<void>;
  /** true once IS took it; the row's state is then read from IS again. */
  sendExemptionRequest: (reason: string) => Promise<boolean>;
  closeExemption: () => void;
  setExemptionText: (text: string) => void;
}

export const initialRegistrationState: RegistrationState = {
  page: null,
  fetchedAt: null,
  loading: false,
  error: false,
  studium: null,
  plan: null,
  planLoading: false,
  searchQuery: '',
  searchResults: null,
  searchLoading: false,
  picks: [],
  picksLoaded: false,
  refused: [],
  added: [],
  sentAt: null,
  send: { phase: 'idle', attempt: 0, startedAt: null, codes: [], unsent: [] },
  clockOffset: 0,
  clockFromPhone: false,
  sessionLost: false,
  removing: null,
  exemption: null,
  exemptionSent: [],
  readSeq: null,
  choice: null,
  choiceAt: null,
};
