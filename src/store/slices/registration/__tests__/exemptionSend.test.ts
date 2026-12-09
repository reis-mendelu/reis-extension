import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../../useAppStore';
import type { ExemptionAnswer } from '../../../../api/registration/exemptionWrite';
import type { RegistrationIo } from '../registrationTypes';
import * as featureUsage from '../../../../api/featureUsage';
import { form, gone, io, locked, page, pla, read, reset, state, taken } from './exemptionFixture';

const send = (text = 'x') => useAppStore.getState().sendExemptionRequest(text);

describe('sending the žádost o výjimku', () => {
  let track: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    track = vi.spyOn(featureUsage, 'trackFeatureSignal').mockResolvedValue(true);
    reset();
  });
  afterEach(() => track.mockRestore());

  it('IS lists it on a read after the POST: counted once, closed', async () => {
    const fake = io({ loadPage: read(taken) });
    useAppStore.setState({ registrationIo: fake });
    await useAppStore.getState().openExemption(pla);
    expect(await send('Potřebuji ho.')).toBe(true);
    expect(fake.exemptionSend).toHaveBeenCalledWith(form, 'Potřebuji ho.');
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('registration_exemption_send');
    expect(state()).toBeNull();
    expect(useAppStore.getState().registration.page?.arch?.[0]).toBeDefined();
  });

  it('an answer reIS cannot read is no success: IS still offers it, so it can go again', async () => {
    useAppStore.setState({ registrationIo: io() });
    await useAppStore.getState().openExemption(pla);
    expect(await send()).toBe(false);
    expect(state()).toMatchObject({ phase: 'notConfirmed', message: '' });
    expect(locked()).toEqual([]);
    expect(track).not.toHaveBeenCalled();
  });

  it('a timeout IS took after all: the read after the POST says so', async () => {
    useAppStore.setState({
      registrationIo: io({
        exemptionSend: async () => ({ kind: 'failed' }),
        loadPage: read(taken),
      }),
    });
    await useAppStore.getState().openExemption(pla);
    expect(await send()).toBe(true);
    expect(state()).toBeNull();
  });

  it('a page with no žádost on it proves nothing: unknown, not sent', async () => {
    useAppStore.setState({ registrationIo: io({ loadPage: read(gone) }) });
    await useAppStore.getState().openExemption(pla);
    expect(await send()).toBe(false);
    expect(state()).toMatchObject({ phase: 'unknown' });
    expect(locked()).toEqual(['PLA']);
    expect(track).not.toHaveBeenCalled();
  });

  it('a read already under way when IS answers decides nothing', async () => {
    let early: (v: Awaited<ReturnType<RegistrationIo['loadPage']>>) => void = () => {};
    const loadPage = vi
      .fn<RegistrationIo['loadPage']>()
      .mockImplementationOnce(() => new Promise((r) => (early = r)))
      .mockImplementation(read(taken));
    useAppStore.setState({ registrationIo: io({ loadPage }) });
    await useAppStore.getState().openExemption(pla);
    const before = useAppStore.getState().loadRegistration({ force: true });
    await vi.waitFor(() => expect(loadPage).toHaveBeenCalledTimes(1));
    const sending = send();
    early({ value: page, serverDate: null, midpoint: 0 });
    await before;
    expect(await sending).toBe(true);
    expect(loadPage).toHaveBeenCalledTimes(2);
  });

  it('no read after a timeout: locked until one comes, then IS decides', async () => {
    const loadPage = vi.fn<RegistrationIo['loadPage']>(() => Promise.reject(new Error('offline')));
    useAppStore.setState({
      registrationIo: io({ exemptionSend: async () => ({ kind: 'failed' }), loadPage }),
    });
    await useAppStore.getState().openExemption(pla);
    expect(await send()).toBe(false);
    expect(state()).toMatchObject({ phase: 'unknown' });
    expect(locked()).toEqual(['PLA']);
    expect(await send()).toBe(false);
    // Later IS answers and still offers it: the button may come back.
    loadPage.mockImplementation(read(page));
    await useAppStore.getState().loadRegistration({ force: true });
    expect(locked()).toEqual([]);
  });

  it('a failed request IS did not take leaves the text for another try', async () => {
    useAppStore.setState({
      registrationIo: io({ exemptionSend: async () => ({ kind: 'failed' }) }),
    });
    await useAppStore.getState().openExemption(pla);
    expect(await send()).toBe(false);
    expect(state()).toMatchObject({ phase: 'failed', form });
    expect(locked()).toEqual([]);
  });

  it('keeps the sheet with IS’s words when IS hands the form back', async () => {
    useAppStore.setState({
      registrationIo: io({
        exemptionSend: async () => ({ kind: 'notConfirmed', message: 'Chybí odůvodnění.' }),
      }),
    });
    await useAppStore.getState().openExemption(pla);
    expect(await send()).toBe(false);
    expect(state()).toMatchObject({ phase: 'notConfirmed', message: 'Chybí odůvodnění.' });
    expect(locked()).toEqual([]);
    expect(track).not.toHaveBeenCalled();
  });

  it('Back mid-send: reopened Registrace keeps the lock and the sending sheet', async () => {
    let answer: (v: ExemptionAnswer) => void = () => {};
    const fake = io({
      exemptionSend: vi.fn(() => new Promise<ExemptionAnswer>((r) => (answer = r))),
      loadPage: read(page),
    });
    useAppStore.setState({ registrationIo: fake });
    await useAppStore.getState().openExemption(pla);
    const sending = send();
    useAppStore.getState().openRegistration();
    await useAppStore.getState().loadRegistration({ force: true });
    expect(state()).toMatchObject({ phase: 'sending' });
    // A read while the POST is out still says "available": the lock holds.
    expect(locked()).toEqual(['PLA']);
    useAppStore.getState().closeExemption();
    await useAppStore.getState().openExemption(pla);
    expect(state()).toBeNull();
    answer({ kind: 'unconfirmed' });
    await sending;
    expect(fake.exemptionSend).toHaveBeenCalledTimes(1);
  });
});
