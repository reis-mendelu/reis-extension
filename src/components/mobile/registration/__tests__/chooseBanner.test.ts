import { describe, expect, it } from 'vitest';
import { chooseBanner } from '../chooseBanner';
import { pragueTime } from '../format';
import {
  initialRegistrationState,
  type RegistrationState,
} from '../../../../store/slices/registration/registrationTypes';

const PEF_AT = Date.parse('2026-12-09T01:45:00Z');
const now = PEF_AT - 10 * 60_000;
const page = {
  windows: [
    {
      workplace: 'PEF',
      faculty: 'PEF',
      period: 'LS 2026/2027',
      start: '09.12.2026 02:45',
      end: '16.12.2026 23:59',
      open: false,
    },
  ],
  arch: [],
  messages: [],
  predaneObdobi: '',
};
const pick = {
  subjectId: '1',
  addValue: '1:5',
  code: 'EBC-WGD',
  name: 'Webová grafika',
  faculty: 'PEF',
  credits: 5,
  openAt: null,
};
const state = (p: Partial<RegistrationState>): RegistrationState => ({
  ...initialRegistrationState,
  page,
  picks: [pick],
  ...p,
});

describe('chooseBanner', () => {
  it('asks to sign in again first when the session expired and picks wait', () => {
    const b = chooseBanner(state({ sessionLost: true }), now, PEF_AT);
    expect(b).toEqual({ kind: 'signedOut', at: PEF_AT });
    expect(pragueTime(PEF_AT)).toBe('2:45');
  });

  it('a lost session with nothing waiting is not a warning', () => {
    expect(chooseBanner(state({ sessionLost: true, picks: [] }), now, null).kind).not.toBe(
      'signedOut'
    );
  });

  it('asks to sign in even when the first read failed or every pick was left unsent', () => {
    expect(chooseBanner(state({ sessionLost: true, page: null }), now, PEF_AT).kind).toBe(
      'signedOut'
    );
    const unsent = state({
      sessionLost: true,
      send: { phase: 'unsent', attempt: 3, startedAt: null, codes: [], unsent: [pick.code] },
    });
    expect(chooseBanner(unsent, now, null)).toEqual({ kind: 'signedOut', at: null });
  });

  it('says when the countdown runs on the phone clock', () => {
    const b = chooseBanner(state({ clockFromPhone: true }), now, PEF_AT);
    expect(b).toMatchObject({ kind: 'before', hasPicks: true, phoneClock: true });
    expect(chooseBanner(state({}), now, PEF_AT)).toMatchObject({ phoneClock: false });
  });

  it('an unknown home faculty is not matched to a window IS gave no faculty for', () => {
    const unknown = {
      ...page.windows[0]!,
      workplace: '?',
      faculty: null,
      start: '09.12.2026 08:00',
    };
    const b = chooseBanner(
      state({ picks: [], page: { ...page, windows: [unknown, ...page.windows] } }),
      now,
      null
    );
    expect(b).toMatchObject({ kind: 'before', window: { faculty: 'PEF' }, at: PEF_AT });
  });
});
