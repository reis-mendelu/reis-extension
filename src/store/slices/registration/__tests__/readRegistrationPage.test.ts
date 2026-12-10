import { describe, expect, it, vi } from 'vitest';
import { makeReadPage } from '../readRegistrationPage';
import {
  initialRegistrationState,
  type RegistrationIo,
  type RegistrationState,
} from '../registrationTypes';
import type { RegistrationPage } from '../../../../api/registration/types';
import type { AppState } from '../../../types';
import type { UnfinishedSubject } from '../../../../api/registration/parseUnfinished';

vi.mock('../../../../utils/reportError', () => ({ logError: vi.fn() }));

const PAGE: RegistrationPage = { windows: [], arch: [], messages: [], predaneObdobi: '829' };

function harness(loadPage: RegistrationIo['loadPage'], start: Partial<RegistrationState> = {}) {
  let registration: RegistrationState = { ...initialRegistrationState, ...start };
  let unfinished: UnfinishedSubject[] | null = null;
  const io = { studium: async () => '1', loadPage } as unknown as RegistrationIo;
  const setUnfinishedSubjects = (u: UnfinishedSubject[]) => (unfinished = u);
  const get = () =>
    ({ registration, registrationIo: io, setUnfinishedSubjects }) as unknown as AppState;
  const patch = (p: Partial<RegistrationState>) => (registration = { ...registration, ...p });
  return {
    read: makeReadPage(get, patch, () => {}),
    state: () => registration,
    unfinished: () => unfinished,
  };
}

describe('readRegistrationPage', () => {
  // The same daily read carries IS's Neukončené předměty for Předměty's card.
  it("hands IS's unfinished subjects to the store", async () => {
    const one: UnfinishedSubject = {
      code: 'EBC-XYZ',
      name: 'Ukázkový předmět',
      faculty: 'PEF',
      period: 'LS 2025/2026',
      note: 'Předmět může být zapsán do období LS 2026/2027.',
    };
    const h = harness(async () => ({
      value: { ...PAGE, unfinished: [one] },
      serverDate: null,
      midpoint: 0,
    }));
    await h.read();
    expect(h.unfinished()).toEqual([one]);
  });

  it('says the time is the phone when IS sent no Date header', async () => {
    const h = harness(async () => ({ value: PAGE, serverDate: null, midpoint: Date.now() }));
    await h.read();
    expect(h.state().clockFromPhone).toBe(true);
    expect(h.state().clockOffset).toBe(0);
  });

  it('takes IS clock from the Date header the GET carried', async () => {
    const now = Date.now();
    const h = harness(async () => ({ value: PAGE, serverDate: now + 4_000, midpoint: now }));
    await h.read();
    expect(h.state().clockFromPhone).toBe(false);
    expect(h.state().clockOffset).toBe(4_500);
  });

  // The transport throws sessionExpired for a page without logout.pl, so a
  // signed-in page with no arch is an IS error page under load (greptile, #862).
  it('a page without the arch is unreadable, not a sign-out: the last page stays', async () => {
    const before = { ...PAGE, predaneObdobi: '830' };
    const h = harness(
      async () => ({ value: { ...PAGE, arch: null }, serverDate: null, midpoint: 0 }),
      { page: before }
    );
    await h.read();
    expect(h.state().sessionLost).toBe(false);
    expect(h.state().page).toBe(before);
    expect(h.state().error).toBe(false);
  });

  it('with nothing read before, a page without the arch is an error', async () => {
    const h = harness(async () => ({
      value: { ...PAGE, arch: null },
      serverDate: null,
      midpoint: 0,
    }));
    await h.read();
    expect(h.state().sessionLost).toBe(false);
    expect(h.state().error).toBe(true);
  });

  it('marks the session lost when the transport says it expired', async () => {
    const h = harness(async () => {
      throw Object.assign(new Error('HTTP 401'), { sessionExpired: true });
    });
    await h.read();
    expect(h.state().sessionLost).toBe(true);
    expect(h.state().error).toBe(true);
  });

  it('clears it once a read gets the arch again', async () => {
    const h = harness(async () => ({ value: PAGE, serverDate: null, midpoint: 0 }), {
      sessionLost: true,
    });
    await h.read();
    expect(h.state().sessionLost).toBe(false);
  });

  it('a plain network error is not a lost session', async () => {
    const h = harness(async () => {
      throw new TypeError('Failed to fetch');
    });
    await h.read();
    expect(h.state().sessionLost).toBe(false);
  });
});
