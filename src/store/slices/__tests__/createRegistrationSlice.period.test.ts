import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../useAppStore';
import { initialRegistrationState, type RegPick } from '../registration/registrationTypes';
import type { RegWindow, RegistrationPage } from '../../../api/registration/types';

vi.mock('../../../services/storage', () => ({
  IndexedDBService: { get: vi.fn(async () => null), set: vi.fn(async () => undefined) },
}));

const io = useAppStore.getState().registrationIo;
afterEach(() =>
  useAppStore.setState({ registrationIo: io, registration: initialRegistrationState })
);

const win = (period: string): RegWindow => ({
  workplace: 'Provozně ekonomická fakulta',
  faculty: 'PEF',
  period,
  start: '01.01.2099 08:00',
  end: '08.01.2099 08:00',
  open: false,
});
const page = (windows: RegWindow[]): RegistrationPage => ({
  windows,
  arch: [],
  messages: [],
  predaneObdobi: '',
});
const pick = (code: string, period?: string): RegPick => ({
  subjectId: code,
  addValue: code,
  code,
  name: code,
  faculty: 'PEF',
  credits: 5,
  openAt: null,
  studium: '100001',
  ...(period ? { period } : {}),
});

function serve(p: RegistrationPage) {
  useAppStore.setState({
    registrationIo: {
      ...io,
      studium: async () => '100001',
      loadPage: async () => ({ value: p, serverDate: null, midpoint: Date.now() }),
    },
  });
}

describe('a pick belongs to the period it was picked in (never sent in the next one)', () => {
  it('remembers the period being registered', () => {
    useAppStore.setState({
      registration: { ...initialRegistrationState, page: page([win('LS 2026/2027')]) },
    });
    useAppStore.getState().addRegistrationPick(pick('EBC-WAF'));
    expect(useAppStore.getState().registration.picks[0]?.period).toBe('LS 2026/2027');
  });

  it('a read of the next period drops the picks of the last one', async () => {
    useAppStore.setState({
      registration: {
        ...initialRegistrationState,
        studium: '100001',
        picksLoaded: true,
        picks: [pick('OLD', 'LS 2026/2027'), pick('NOW', 'ZS 2027/2028'), pick('UNSTAMPED')],
      },
    });
    serve(page([win('ZS 2027/2028')]));
    await useAppStore.getState().loadRegistration({ force: true });
    expect(useAppStore.getState().registration.picks.map((p) => p.code)).toEqual([
      'NOW',
      'UNSTAMPED',
    ]);
  });

  it('a pick stays while any window IS lists is of its period', async () => {
    useAppStore.setState({
      registration: {
        ...initialRegistrationState,
        studium: '100001',
        picksLoaded: true,
        picks: [pick('LS', 'LS 2026/2027')],
      },
    });
    serve(page([win('ZS 2026/2027'), win('LS 2026/2027')]));
    await useAppStore.getState().loadRegistration({ force: true });
    expect(useAppStore.getState().registration.picks.map((p) => p.code)).toEqual(['LS']);
  });

  it('a page with no window yet keeps every pick', async () => {
    useAppStore.setState({
      registration: {
        ...initialRegistrationState,
        studium: '100001',
        picksLoaded: true,
        picks: [pick('OLD', 'LS 2026/2027')],
      },
    });
    serve(page([]));
    await useAppStore.getState().loadRegistration({ force: true });
    expect(useAppStore.getState().registration.picks.map((p) => p.code)).toEqual(['OLD']);
  });
});
