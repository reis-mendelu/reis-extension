import { vi } from 'vitest';
import type { Mock } from 'vitest';
import { createRegistrationSportSlice } from '../createRegistrationSportSlice';
import { initialRegistrationState } from '../registration/registrationTypes';
import type { RegSubject } from '../../../api/registration/types';
import { IndexedDBService } from '../../../services/storage';
import type { AppState } from '../../types';

type State = AppState;

export const subject = (code: string): RegSubject => ({
  subjectId: `id-${code}`,
  addValue: `id-${code}`,
  code,
  name: code,
  faculty: 'CSA',
  credits: code.startsWith('KRED') ? 1 : 0,
});

export const archRow = (code: string) => ({
  code,
  name: code,
  subjectId: `a-${code}`,
  faculty: 'CSA',
  required: false,
  credits: 0,
  insertedAt: '',
  limit: null,
  rank: 8,
  rowId: `a-${code}`,
  met: true,
  reasons: [],
  exemption: null,
});

export interface SportHarness {
  readonly state: State;
  search: Mock;
  picks: () => string[];
}

/**
 * The sport slice over a store stub whose pick actions mirror v1's
 * createRegistrationSlice (companions included). The test file mocks storage.
 */
export function sportHarness(): SportHarness {
  let state: State;
  vi.mocked(IndexedDBService.set).mockClear();
  const search: Mock = vi.fn(async (_ctx: unknown, text: string) => ({
    results: text === 'NOPE' ? [] : [subject(`${text}X`), subject(text)],
    page: { windows: [], arch: [], messages: [], predaneObdobi: '' },
  }));
  const set: Mock = vi.fn((updater: unknown) => {
    const patch = typeof updater === 'function' ? updater(state) : updater;
    state = { ...state, ...patch };
  });
  const get = (() => state) as never;
  state = {
    registration: {
      ...initialRegistrationState,
      studium: '1',
      page: {
        windows: [
          {
            workplace: 'CSA',
            faculty: 'CSA',
            period: 'LS 2026/2027',
            start: '07.12.2026 00:00',
            end: '20.12.2026 23:59',
            open: true,
          },
        ],
        arch: [],
        messages: [],
        predaneObdobi: '1',
      },
    },
    registrationIo: { search },
    userProgramme: 'B-OI',
    language: 'cz',
    studyPlanDual: {
      cz: {
        title: 'B-OI',
        isFulfilled: false,
        creditsAcquired: 0,
        creditsRequired: 180,
        blocks: [],
      },
      en: {
        title: 'B-OI',
        isFulfilled: false,
        creditsAcquired: 0,
        creditsRequired: 180,
        blocks: [],
      },
    },
    pushSheet: vi.fn(),
    // v1's companion picks (createRegistrationSlice): a companion waits
    // right behind its lead, marked `after`, and leaves with it.
    addRegistrationPick: (s: RegSubject, opts?: { companion?: RegSubject }) =>
      set((st: State) => {
        // As v1: a companion for a lead already waiting goes right behind it.
        const picks = st.registration.picks;
        const c = opts?.companion;
        const comp =
          c && !picks.some((p) => p.code === c.code) ? [{ ...c, openAt: null, after: s.code }] : [];
        const at = picks.findIndex((p) => p.code === s.code);
        if (at >= 0 && !comp.length) return {};
        const next =
          at >= 0
            ? [...picks.slice(0, at + 1), ...comp, ...picks.slice(at + 1)]
            : [...picks, { ...s, openAt: null }, ...comp];
        return { registration: { ...st.registration, picks: next } };
      }),
    removeRegistrationPick: (code: string) => {
      const companions = state.registration.picks.filter((p) => p.after === code);
      set((st: State) => ({
        registration: {
          ...st.registration,
          picks: st.registration.picks.filter((p) => p.code !== code && p.after !== code),
        },
      }));
      // As v1 does: a credit that left with its sport goes to the next one.
      if (companions.length) state.reattachSportCredit(companions);
    },
  } as unknown as State;
  Object.assign(state, createRegistrationSportSlice(set as never, get, {} as never));
  return {
    get state() {
      return state;
    },
    search,
    picks: () => state.registration.picks.map((p) => p.code),
  };
}
