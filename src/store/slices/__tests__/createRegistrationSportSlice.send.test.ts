import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexedDBService } from '../../../services/storage';
import { sportHarness, type SportHarness } from './sportSliceHarness';

vi.mock('../../../services/storage', () => ({
  IndexedDBService: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue(undefined),
  },
}));

describe('createRegistrationSportSlice: during a send', () => {
  let h: SportHarness;

  beforeEach(() => {
    vi.mocked(IndexedDBService.set).mockClear();
    h = sportHarness();
  });

  it('a sport being sent cannot be removed, so its credit stays tied to it', async () => {
    await h.state.addSportPick('PLA');
    await h.state.addSportPick('PIL');
    h.state.registration.send = {
      ...h.state.registration.send,
      phase: 'sending',
      codes: ['PLA', 'PIL'],
    };
    h.state.removeSportPick('PLA');
    await new Promise((r) => setTimeout(r, 0));
    expect(h.state.registration.picks.map((p) => [p.code, p.after])).toEqual([
      ['PLA', undefined],
      ['KRED', 'PLA'],
      ['PIL', undefined],
    ]);
  });

  it('"Bez kreditu" leaves a credit that is being sent where it is', async () => {
    await h.state.addSportPick('PLA');
    h.state.registration.send = {
      ...h.state.registration.send,
      phase: 'sending',
      codes: ['PLA', 'KRED'],
    };
    await h.state.setSportCreditOptOut(true);
    expect(h.picks()).toEqual(['PLA', 'KRED']);
    expect(h.state.registrationSport.optOut).toEqual([]);
  });

  it('"Přidat kredit" waits while its sport is being sent', async () => {
    h.state.registrationSport.optOut = [];
    await h.state.addSportPick('PLA');
    h.state.removeRegistrationPick('KRED');
    h.state.registration.send = { ...h.state.registration.send, phase: 'sending', codes: ['PLA'] };
    await h.state.addSportCredit();
    expect(h.picks()).toEqual(['PLA']);
  });
});
