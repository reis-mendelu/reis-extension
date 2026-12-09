import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../../useAppStore';
import { parseExemptionForm, type ExemptionForm } from '../../../../api/registration/exemption';
import { parseRegistrationPage } from '../../../../api/registration/parsePage';
import type { ArchRow } from '../../../../api/registration/types';
import type { RegistrationIo } from '../registrationTypes';
import type { ExemptionAnswer } from '../../../../api/registration/exemptionWrite';
import * as featureUsage from '../../../../api/featureUsage';

const fx = (name: string) =>
  readFileSync(
    resolve(__dirname, '../../../../api/registration/__fixtures__/zadost', name),
    'utf8'
  );
const form = parseExemptionForm(fx('form.html')) as ExemptionForm;
const page = parseRegistrationPage(fx('arch-over-limit.html'));
const pla = page.arch?.find((r) => r.code === 'PLA') as ArchRow;

function io(over: Partial<RegistrationIo> = {}): RegistrationIo {
  return {
    studium: async () => '100001',
    loadPage: vi.fn(async () => ({ value: page, serverDate: null, midpoint: 0 })),
    loadPlan: vi.fn(),
    search: vi.fn(),
    add: vi.fn(),
    remove: vi.fn(),
    exemptionForm: vi.fn(async () => form),
    exemptionSend: vi.fn(async () => ({ kind: 'unconfirmed' as const })),
    garant: vi.fn(async () => 'Mgr. Jan Novák'),
    ...over,
  } as RegistrationIo;
}

const state = () => useAppStore.getState().registration.exemption;
const locked = () => useAppStore.getState().registration.exemptionSent;
/** IS's page once it lists PLA's žádost. */
const taken = {
  ...page,
  arch: (page.arch ?? []).map((r) =>
    r.code === 'PLA'
      ? { ...r, exemption: { kind: 'waiting' as const, label: '', sentOn: null } }
      : r
  ),
};
const read = (value: typeof page) => vi.fn(async () => ({ value, serverDate: null, midpoint: 0 }));

describe('the žádost o výjimku in the store', () => {
  let track: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    track = vi.spyOn(featureUsage, 'trackFeatureSignal').mockResolvedValue(true);
    useAppStore.getState().closeExemption();
    const r = useAppStore.getState().registration;
    useAppStore.setState({ registration: { ...r, exemptionSent: [] } });
  });
  afterEach(() => track.mockRestore());

  it('opens on the row, then reads IS’s form and the garant', async () => {
    const fake = io();
    useAppStore.setState({ registrationIo: fake });
    const opening = useAppStore.getState().openExemption(pla);
    expect(state()).toMatchObject({ code: 'PLA', name: 'Plavání', phase: 'loading' });
    await opening;
    expect(fake.exemptionForm).toHaveBeenCalledWith(
      '/auth/student/zadani_zadosti.pl?id=900973;studium=100001;omez=;lang=cz'
    );
    expect(fake.garant).toHaveBeenCalledWith('169301');
    expect(state()).toMatchObject({ phase: 'ready', form, garant: 'Mgr. Jan Novák' });
  });

  it('says IS offers none when the form does not come', async () => {
    useAppStore.setState({ registrationIo: io({ exemptionForm: async () => null }) });
    await useAppStore.getState().openExemption(pla);
    expect(state()).toMatchObject({ phase: 'unavailable' });
  });

  it('a missing garant is no failure', async () => {
    useAppStore.setState({
      registrationIo: io({ garant: () => Promise.reject(new Error('x')) }),
    });
    await useAppStore.getState().openExemption(pla);
    expect(state()).toMatchObject({ phase: 'ready', garant: null });
  });

  it('opens nothing on a row IS offers no žádost for', async () => {
    const fake = io();
    useAppStore.setState({ registrationIo: fake });
    await useAppStore.getState().openExemption({ ...pla, exemption: null });
    expect(state()).toBeNull();
    expect(fake.exemptionForm).not.toHaveBeenCalled();
  });

  it('IS lists it after the POST: counted once, closed, and locked', async () => {
    const fake = io({ loadPage: read(taken) });
    useAppStore.setState({ registrationIo: fake });
    await useAppStore.getState().openExemption(pla);
    expect(await useAppStore.getState().sendExemptionRequest('Potřebuji ho.')).toBe(true);
    expect(fake.exemptionSend).toHaveBeenCalledWith(form, 'Potřebuji ho.');
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('registration_exemption_send');
    expect(state()).toBeNull();
    expect(locked()).toEqual(['PLA']);
    // A row that still reads 'available' (an older read) cannot open it again.
    await useAppStore.getState().openExemption(pla);
    expect(state()).toBeNull();
    expect(fake.exemptionForm).toHaveBeenCalledTimes(1);
  });

  it('an answer reIS cannot read is no success: IS still offers it, so it can go again', async () => {
    useAppStore.setState({ registrationIo: io() });
    await useAppStore.getState().openExemption(pla);
    expect(await useAppStore.getState().sendExemptionRequest('x')).toBe(false);
    expect(state()).toMatchObject({ phase: 'notConfirmed', message: '' });
    expect(locked()).toEqual([]);
    expect(track).not.toHaveBeenCalled();
  });

  it('a timeout IS took after all: the read after the POST says so', async () => {
    const fake = io({ exemptionSend: async () => ({ kind: 'failed' }), loadPage: read(taken) });
    useAppStore.setState({ registrationIo: fake });
    await useAppStore.getState().openExemption(pla);
    expect(await useAppStore.getState().sendExemptionRequest('x')).toBe(true);
    expect(state()).toBeNull();
    expect(locked()).toEqual(['PLA']);
  });

  it('a timeout and no read after it: stays locked, never a second e-mail', async () => {
    useAppStore.setState({
      registrationIo: io({
        exemptionSend: async () => ({ kind: 'failed' }),
        loadPage: () => Promise.reject(new Error('offline')),
      }),
    });
    await useAppStore.getState().openExemption(pla);
    expect(await useAppStore.getState().sendExemptionRequest('x')).toBe(false);
    expect(state()).toMatchObject({ phase: 'unknown' });
    expect(locked()).toEqual(['PLA']);
    expect(await useAppStore.getState().sendExemptionRequest('x')).toBe(false);
  });

  it('a failed request IS did not take leaves the text for another try', async () => {
    useAppStore.setState({
      registrationIo: io({ exemptionSend: async () => ({ kind: 'failed' }) }),
    });
    await useAppStore.getState().openExemption(pla);
    expect(await useAppStore.getState().sendExemptionRequest('x')).toBe(false);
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
    expect(await useAppStore.getState().sendExemptionRequest('x')).toBe(false);
    expect(state()).toMatchObject({ phase: 'notConfirmed', message: 'Chybí odůvodnění.' });
    expect(locked()).toEqual([]);
    expect(track).not.toHaveBeenCalled();
  });

  it('Back mid-send: Registrace reopened keeps the lock and the sending sheet', async () => {
    let answer: (v: { kind: 'unconfirmed' }) => void = () => {};
    const fake = io({
      exemptionSend: vi.fn(() => new Promise<ExemptionAnswer>((r) => (answer = r))),
      loadPage: read(taken),
    });
    useAppStore.setState({ registrationIo: fake });
    await useAppStore.getState().openExemption(pla);
    const sending = useAppStore.getState().sendExemptionRequest('x');
    expect(locked()).toEqual(['PLA']);
    useAppStore.getState().openRegistration();
    expect(state()).toMatchObject({ phase: 'sending' });
    useAppStore.getState().closeExemption();
    await useAppStore.getState().openExemption(pla);
    expect(state()).toBeNull();
    answer({ kind: 'unconfirmed' });
    await sending;
    expect(fake.exemptionSend).toHaveBeenCalledTimes(1);
  });

  it('a draft of another subject is not closed by this one’s answer', async () => {
    let answer: (v: { kind: 'unconfirmed' }) => void = () => {};
    useAppStore.setState({
      registrationIo: io({
        exemptionSend: () => new Promise((r) => (answer = r)),
        loadPage: read(taken),
      }),
    });
    await useAppStore.getState().openExemption(pla);
    const sending = useAppStore.getState().sendExemptionRequest('x');
    const r = useAppStore.getState().registration;
    useAppStore.setState({
      registration: { ...r, exemption: { ...r.exemption!, code: 'LEZ', phase: 'ready' } },
    });
    answer({ kind: 'unconfirmed' });
    await sending;
    expect(state()).toMatchObject({ code: 'LEZ' });
  });
});
