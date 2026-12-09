import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import { createRegistrationSportSlice } from '../createRegistrationSportSlice';
import { initialRegistrationState } from '../registration/registrationTypes';
import type { RegSubject } from '../../../api/registration/types';
import { IndexedDBService } from '../../../services/storage';
import type { AppState } from '../../types';

vi.mock('../../../services/storage', () => ({
  IndexedDBService: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue(undefined),
  },
}));

const subject = (code: string): RegSubject => ({
  subjectId: `id-${code}`,
  addValue: `id-${code}`,
  code,
  name: code,
  faculty: 'CSA',
  credits: code.startsWith('KRED') ? 1 : 0,
});

type State = AppState;

const archRow = (code: string) => ({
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

describe('createRegistrationSportSlice', () => {
  let state: State;
  let set: Mock;
  let search: Mock;

  const picks = () => state.registration.picks.map((p) => p.code);

  beforeEach(() => {
    vi.mocked(IndexedDBService.set).mockClear();
    search = vi.fn(async (_ctx: unknown, text: string) => ({
      results: text === 'NOPE' ? [] : [subject(`${text}X`), subject(text)],
      page: { windows: [], arch: [], messages: [], predaneObdobi: '' },
    }));
    set = vi.fn((updater: unknown) => {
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
          const picks = st.registration.picks;
          if (picks.some((p) => p.code === s.code)) return {};
          const c = opts?.companion;
          const comp =
            c && !picks.some((p) => p.code === c.code)
              ? [{ ...c, openAt: null, after: s.code }]
              : [];
          return {
            registration: {
              ...st.registration,
              picks: [...picks, { ...s, openAt: null }, ...comp],
            },
          };
        }),
      removeRegistrationPick: (code: string) =>
        set((st: State) => ({
          registration: {
            ...st.registration,
            picks: st.registration.picks.filter((p) => p.code !== code && p.after !== code),
          },
        })),
    } as unknown as State;
    Object.assign(state, createRegistrationSportSlice(set as never, get, {} as never));
  });

  it('a sport is found in IS by its exact code, and brings KRED with it', async () => {
    await state.addSportPick('PLA');
    expect(search).toHaveBeenCalledWith(expect.anything(), 'PLA');
    expect(picks()).toEqual(['PLA', 'KRED']);
  });

  it('a second sport that semester comes without a credit', async () => {
    await state.addSportPick('PLA');
    await state.addSportPick('PIL');
    expect(picks()).toEqual(['PLA', 'KRED', 'PIL']);
  });

  it('Posilovna comes without a credit', async () => {
    await state.addSportPick('POS');
    expect(picks()).toEqual(['POS']);
  });

  it('after KRED the credit is KRED2', async () => {
    state.studyPlanDual!.cz.blocks = [
      {
        title: 'x',
        groups: [
          {
            name: 'g',
            statusDescription: '',
            subjects: [
              {
                id: '1',
                code: 'KRED',
                name: 'Sport - kredit',
                credits: 1,
                type: 'zak',
                isEnrolled: false,
                isFulfilled: true,
                enrollmentCount: 1,
                rawStatusText: '',
              },
            ],
          },
        ],
      },
    ];
    await state.addSportPick('VOL1');
    expect(picks()).toEqual(['VOL1', 'KRED2']);
  });

  it('says so when IS does not find the sport, and picks nothing', async () => {
    search.mockResolvedValueOnce({ results: [], page: state.registration.page });
    await state.addSportPick('PLA');
    expect(picks()).toEqual([]);
    expect(state.registrationSport.notFound).toBe('PLA');
  });

  it('"Bez kreditu" removes the credit and remembers it for the semester', async () => {
    await state.addSportPick('PLA');
    await state.setSportCreditOptOut(true);
    expect(picks()).toEqual(['PLA']);
    expect(state.registrationSport.optOut).toEqual(['1:LS 2026/2027']);
    expect(IndexedDBService.set).toHaveBeenCalledWith('meta', 'registration_sport_credit_optout', [
      '1:LS 2026/2027',
    ]);
    await state.addSportPick('PIL');
    expect(picks()).toEqual(['PLA', 'PIL']);
  });

  it('undoing "Bez kreditu" brings the credit back', async () => {
    await state.addSportPick('PLA');
    await state.setSportCreditOptOut(true);
    await state.setSportCreditOptOut(false);
    expect(state.registration.picks.map((p) => [p.code, p.after])).toEqual([
      ['PLA', undefined],
      ['KRED', 'PLA'],
    ]);
  });

  it('"Přidat kredit" adds the credit for a sport already in the arch (8d)', async () => {
    state.registration.page!.arch = [
      {
        code: 'STRD',
        name: 'Street dance',
        subjectId: '9',
        faculty: 'CSA',
        required: false,
        credits: 0,
        insertedAt: '',
        limit: null,
        rank: 8,
        rowId: '9',
        met: true,
        reasons: [],
        exemption: null,
      },
    ];
    await state.addSportCredit();
    expect(picks()).toEqual(['KRED']);
  });

  it('removing the sport removes a credit left with no sport', async () => {
    await state.addSportPick('PLA');
    state.removeSportPick('PLA');
    expect(picks()).toEqual([]);
  });

  it('a sport picked after one already in the arch brings no credit (8d owns that)', async () => {
    state.registration.page!.arch = [archRow('STRD')];
    await state.addSportPick('PIL');
    expect(picks()).toEqual(['PIL']);
  });

  it("the credit waits as its sport's companion, sent after it", async () => {
    await state.addSportPick('PLA');
    expect(state.registration.picks.map((p) => [p.code, p.after])).toEqual([
      ['PLA', undefined],
      ['KRED', 'PLA'],
    ]);
  });

  it('removing the sport with the credit hands the credit to the next picked sport', async () => {
    await state.addSportPick('PLA');
    await state.addSportPick('PIL');
    state.removeSportPick('PLA');
    await vi.waitFor(() =>
      expect(state.registration.picks.map((p) => [p.code, p.after])).toEqual([
        ['PIL', undefined],
        ['KRED', 'PIL'],
      ])
    );
  });

  it('"Přidat kredit" for a sport in the arch is a plain pick, sent at once', async () => {
    state.registration.page!.arch = [archRow('STRD')];
    await state.addSportCredit();
    expect(state.registration.picks.map((p) => [p.code, p.after])).toEqual([['KRED', undefined]]);
  });

  it('"Přidat kredit" adds nothing when there is no sport to ride with', async () => {
    await state.addSportCredit();
    expect(picks()).toEqual([]);
  });

  it('"Bez kreditu" is read before the credit is added from 8d', async () => {
    vi.mocked(IndexedDBService.get).mockResolvedValueOnce(['1:LS 2026/2027']);
    state.registration.page!.arch = [archRow('STRD')];
    await state.loadSportCreditOptOut();
    expect(state.registrationSport.optOut).toEqual(['1:LS 2026/2027']);
    await state.addSportCredit();
    expect(picks()).toEqual([]);
  });
});
