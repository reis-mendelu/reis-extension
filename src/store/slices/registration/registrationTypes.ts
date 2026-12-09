import type { PlanGroups, RegSubject, RegistrationPage } from '../../../api/registration/types';
import type { RegistrationContext, Timed } from '../../../api/registration/registration';

/** A subject waiting in "Čeká na odeslání". Lives on the device (Claude's call 6). */
export interface RegPick extends RegSubject {
  /** IS's own "bude jej možné přidat od …", once IS has said it; beats the window table. */
  openAt: string | null;
  /** The study it was picked in; picks never cross to another study. */
  studium?: string;
  /** A companion (the sport's credit, decision 22): sent right after this code got in, never alone. */
  after?: string;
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
  send: RegistrationSendState;
  /** IS clock minus the phone's, in ms; 0 unless the phone is clearly off. */
  clockOffset: number;
  /** IS sent no Date header: the send fires on the phone's own clock. */
  clockFromPhone: boolean;
  /** The last read found the IS session expired: nothing can be sent until sign-in. */
  sessionLost: boolean;
  /** An arch row being removed, for the button's busy state. */
  removing: string | null;
}

export interface RegistrationSlice {
  registration: RegistrationState;
  registrationIo: RegistrationIo;
  /** The daily read (boot) or a fresh one (`force`, when Registrace opens). */
  loadRegistration: (opts?: { force?: boolean }) => Promise<void>;
  openRegistration: () => void;
  openRegistrationAdd: () => void;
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
  send: { phase: 'idle', attempt: 0, startedAt: null, codes: [], unsent: [] },
  clockOffset: 0,
  clockFromPhone: false,
  sessionLost: false,
  removing: null,
};
