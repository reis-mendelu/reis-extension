import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ExemptionSheet } from '../ExemptionSheet';
import { useAppStore } from '../../../../store/useAppStore';
import type { ExemptionForm } from '../../../../api/registration/exemption';

const FORM: ExemptionForm = {
  action: '/auth/student/zadani_zadosti.pl',
  title: 'PLA Plavání',
  hidden: [['id', '900973']],
  reasonField: 'oduvodneni',
  submit: ['podat_zadost', 'Podat žádost'],
};

const sendExemptionRequest = vi.fn(async () => true);
const closeExemption = vi.fn();

function withDraft(draft: object | null) {
  const s = useAppStore.getState();
  useAppStore.setState({
    language: 'cz',
    registration: { ...s.registration, exemption: draft },
    sendExemptionRequest,
    closeExemption,
  } as never);
}

describe('the žádost sheet (10b)', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });
  const draft = (over: object = {}) => ({
    id: 1,
    text: null,
    code: 'PLA',
    name: 'Plavání',
    phase: 'ready',
    form: FORM,
    garant: 'Mgr. Jan Novák',
    message: '',
    ...over,
  });

  it('names the garant and comes with a polite request ready to send', () => {
    withDraft(draft());
    render(<ExemptionSheet />);
    // P3c: the action as the title, the subject under it.
    expect(screen.getByText('Požádat o výjimku')).toBeInTheDocument();
    expect(screen.getByText('Plavání')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Žádost dostane garant (Mgr. Jan Novák) e-mailem. Limit obvykle rozšíří, stačí napsat, že předmět chceš.'
      )
    ).toBeInTheDocument();
    const box = screen.getByLabelText('Zpráva garantovi');
    expect(box).toHaveValue(
      'Dobrý den, prosím o zápis do předmětu Plavání, kapacita je už plná. Děkuji.'
    );
    const send = screen.getByRole('button', { name: 'Odeslat žádost' });
    expect(send).toBeEnabled();
    fireEvent.click(send);
    expect(sendExemptionRequest).toHaveBeenCalledWith(
      'Dobrý den, prosím o zápis do předmětu Plavání, kapacita je už plná. Děkuji.'
    );
  });

  it('an emptied box sends nothing', () => {
    withDraft(draft());
    render(<ExemptionSheet />);
    fireEvent.change(screen.getByLabelText('Zpráva garantovi'), { target: { value: '  ' } });
    expect(screen.getByRole('button', { name: 'Odeslat žádost' })).toBeDisabled();
  });

  it('while sending it cannot be closed or sent again', () => {
    withDraft(draft({ phase: 'sending' }));
    render(<ExemptionSheet />);
    expect(screen.getByRole('button', { name: 'Zrušit' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Odesílám/ })).toBeDisabled();
  });

  it('without a garant name it still says who gets it', () => {
    withDraft(draft({ garant: null }));
    render(<ExemptionSheet />);
    expect(
      screen.getByText(
        'Žádost dostane garant e-mailem. Limit obvykle rozšíří, stačí napsat, že předmět chceš.'
      )
    ).toBeInTheDocument();
  });

  it('Zrušit closes it', () => {
    withDraft(draft());
    render(<ExemptionSheet />);
    fireEvent.click(screen.getByRole('button', { name: 'Zrušit' }));
    expect(closeExemption).toHaveBeenCalled();
  });

  it('Escape closes this sheet only, and never mid-send', () => {
    withDraft(draft());
    render(<ExemptionSheet />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(closeExemption).toHaveBeenCalledTimes(1);
    cleanup();
    closeExemption.mockClear();
    withDraft(draft({ phase: 'sending' }));
    render(<ExemptionSheet />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(closeExemption).not.toHaveBeenCalled();
  });

  it('what the student wrote lives on the draft', () => {
    withDraft(draft({ text: 'Plavu závodně.' }));
    render(<ExemptionSheet />);
    expect(screen.getByLabelText('Zpráva garantovi')).toHaveValue('Plavu závodně.');
  });

  it('IS offers no form: says so and sends nothing', () => {
    withDraft(draft({ phase: 'unavailable', form: null }));
    render(<ExemptionSheet />);
    expect(screen.getByText('IS teď žádost nenabízí. Zkus to v IS.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Odeslat žádost' })).toBeNull();
  });

  it('IS did not say whether it took it: no second send from here', () => {
    withDraft(draft({ phase: 'unknown' }));
    render(<ExemptionSheet />);
    expect(
      screen.getByText(
        'Nepodařilo se ověřit, jestli IS žádost přijal. Podívej se do IS, než ji pošleš znovu.'
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Odeslat žádost' })).toBeNull();
  });

  it('IS handed it back: its words', () => {
    withDraft(draft({ phase: 'notConfirmed', message: 'Chybí odůvodnění.' }));
    render(<ExemptionSheet />);
    expect(screen.getByText('IS žádost nepřijal: Chybí odůvodnění.')).toBeInTheDocument();
  });

  it('says the limit IS gave the subject, never a place in the queue (P3c, rule 8)', () => {
    withDraft(draft());
    const s = useAppStore.getState();
    useAppStore.setState({
      registration: {
        ...s.registration,
        page: {
          windows: [],
          messages: [],
          predaneObdobi: '',
          arch: [{ code: 'PLA', limit: 20, rank: 31 }],
        },
      },
    } as never);
    render(<ExemptionSheet />);
    expect(screen.getByText('Za limitem 20, místa jsou plná.')).toBeInTheDocument();
    expect(screen.queryByText(/31/)).toBeNull();
  });
});
