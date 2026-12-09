import { describe, expect, it, vi } from 'vitest';
import { makeReadPage } from '../readRegistrationPage';
import {
  initialRegistrationState,
  type RegistrationIo,
  type RegistrationState,
} from '../registrationTypes';
import type { RegistrationPage } from '../../../../api/registration/types';
import type { AppState } from '../../../types';

vi.mock('../../../../utils/reportError', () => ({ logError: vi.fn() }));

const PAGE: RegistrationPage = { windows: [], arch: [], messages: [], predaneObdobi: '829' };

function harness(loadPage: RegistrationIo['loadPage'], start: Partial<RegistrationState> = {}) {
  let registration: RegistrationState = { ...initialRegistrationState, ...start };
  const io = { studium: async () => '1', loadPage } as unknown as RegistrationIo;
  const get = () => ({ registration, registrationIo: io }) as unknown as AppState;
  const patch = (p: Partial<RegistrationState>) => (registration = { ...registration, ...p });
  return { read: makeReadPage(get, patch, () => {}), state: () => registration };
}

describe('readRegistrationPage', () => {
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

  it('marks the session lost when the page comes back without the arch', async () => {
    const h = harness(async () => ({
      value: { ...PAGE, arch: null },
      serverDate: null,
      midpoint: 0,
    }));
    await h.read();
    expect(h.state().sessionLost).toBe(true);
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
