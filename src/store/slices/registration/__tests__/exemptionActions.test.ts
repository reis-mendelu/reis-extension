import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../../../useAppStore';
import type { ExemptionForm } from '../../../../api/registration/exemption';
import { form, io, locked, pla, reset, state } from './exemptionFixture';

describe('opening the žádost o výjimku', () => {
  beforeEach(reset);

  it('opens on the row, then reads IS’s form and the garant', async () => {
    const fake = io();
    useAppStore.setState({ registrationIo: fake });
    const opening = useAppStore.getState().openExemption(pla);
    expect(state()).toMatchObject({ code: 'PLA', name: 'Plavání', phase: 'loading', text: null });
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

  it('a form for an earlier opening never lands on this one', async () => {
    const answers: ((f: ExemptionForm | null) => void)[] = [];
    useAppStore.setState({
      registrationIo: io({ exemptionForm: () => new Promise((r) => answers.push(r)) }),
    });
    const first = useAppStore.getState().openExemption(pla);
    useAppStore.getState().closeExemption();
    const second = useAppStore.getState().openExemption(pla);
    answers[1]?.(form);
    await second;
    expect(state()).toMatchObject({ phase: 'ready' });
    answers[0]?.(null);
    await first;
    expect(state()).toMatchObject({ phase: 'ready', form });
  });

  it('keeps what the student wrote on the draft, so Back keeps it', async () => {
    useAppStore.setState({ registrationIo: io() });
    await useAppStore.getState().openExemption(pla);
    useAppStore.getState().setExemptionText('Prosím, plavu závodně.');
    expect(state()).toMatchObject({ text: 'Prosím, plavu závodně.' });
  });

  it('reopening Registrace drops an untouched sheet, keeps one with the student’s words', async () => {
    useAppStore.setState({ registrationIo: io() });
    await useAppStore.getState().openExemption(pla);
    useAppStore.getState().openRegistration();
    expect(state()).toBeNull();
    await useAppStore.getState().openExemption(pla);
    useAppStore.getState().setExemptionText('Plavu závodně.');
    useAppStore.getState().openRegistration();
    expect(state()).toMatchObject({ text: 'Plavu závodně.' });
    const r = useAppStore.getState().registration;
    useAppStore.setState({
      registration: { ...r, exemption: { ...r.exemption!, text: null, phase: 'failed' } },
    });
    useAppStore.getState().openRegistration();
    expect(state()).toMatchObject({ phase: 'failed' });
    // Words typed while IS's form is still loading are kept too.
    useAppStore.setState({
      registration: { ...r, exemption: { ...r.exemption!, text: 'Už píšu.', phase: 'loading' } },
    });
    useAppStore.getState().openRegistration();
    expect(state()).toMatchObject({ text: 'Už píšu.' });
  });

  it('a locked subject does not open again', async () => {
    const fake = io();
    useAppStore.setState({ registrationIo: fake });
    const r = useAppStore.getState().registration;
    useAppStore.setState({ registration: { ...r, exemptionSent: [{ code: 'PLA', at: 1 }] } });
    await useAppStore.getState().openExemption(pla);
    expect(state()).toBeNull();
    expect(locked()).toEqual(['PLA']);
    expect(fake.exemptionForm).not.toHaveBeenCalled();
  });
});
