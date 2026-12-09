import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ArchExemptionNote } from '../ArchExemptionNote';
import { exemptionChip } from '../exemptionChip';
import { ExemptionSheet } from '../ExemptionSheet';
import { useAppStore } from '../../../../store/useAppStore';
import type { ArchRow } from '../../../../api/registration/types';
import type { ExemptionForm } from '../../../../api/registration/exemption';

const PLA: ArchRow = {
  code: 'PLA',
  name: 'Plavání',
  subjectId: '169301',
  faculty: 'CSA',
  required: false,
  credits: 0,
  insertedAt: '09.12.2026 01:58:58',
  limit: 20,
  rank: 25,
  rowId: '900973',
  met: false,
  reasons: ['Překročen limit přihlášených.'],
  exemption: { kind: 'available', href: '/auth/student/zadani_zadosti.pl?id=900973' },
};
const FORM: ExemptionForm = {
  action: '/auth/student/zadani_zadosti.pl',
  title: 'PLA Plavání',
  hidden: [['id', '900973']],
  reasonField: 'oduvodneni',
  submit: ['podat_zadost', 'Podat žádost'],
};

const openExemption = vi.fn(async () => {});
const sendExemptionRequest = vi.fn(async () => true);
const closeExemption = vi.fn();
const openRegistrationAdd = vi.fn();

function withDraft(draft: object | null) {
  const s = useAppStore.getState();
  useAppStore.setState({
    language: 'cz',
    registration: { ...s.registration, exemption: draft },
    openExemption,
    sendExemptionRequest,
    closeExemption,
    openRegistrationAdd,
  } as never);
}

describe('the žádost on a red arch row (10a, 10c)', () => {
  beforeEach(() => withDraft(null));
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('over its limit: the queue, the way out, and the button', () => {
    render(<ArchExemptionNote row={PLA} />);
    expect(
      screen.getByText(
        'Plno, jsi ve frontě: limit je 20 a jsi 25. Posuneš se, když se někdo odhlásí, nebo požádej o výjimku.'
      )
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Požádat o výjimku' }));
    expect(openExemption).toHaveBeenCalledWith(PLA);
  });

  it('another reason: IS’s words, and no button (decision 1)', () => {
    render(<ArchExemptionNote row={{ ...PLA, reasons: ['Nesplněné prerekvizity: EBC-ALG.'] }} />);
    expect(screen.getByText('IS: Nesplněné prerekvizity: EBC-ALG.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Požádat o výjimku' })).toBeNull();
  });

  it('a green row says nothing', () => {
    const { container } = render(
      <ArchExemptionNote row={{ ...PLA, met: true, reasons: [], exemption: null }} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('waiting: when it went, and who answers', () => {
    const row: ArchRow = {
      ...PLA,
      exemption: { kind: 'waiting', label: 'Žádost podána 09.12.2026', sentOn: '09.12.2026' },
    };
    render(<ArchExemptionNote row={row} />);
    expect(
      screen.getByText('Odesláno 9. 12. Garant odpoví e-mailem, výsledek uvidíš tady.')
    ).toBeInTheDocument();
    expect(exemptionChip(row)).toEqual({
      tone: 'info',
      key: 'registration.exemption.chipWaiting',
    });
  });

  it('approved: a green chip and nothing to do', () => {
    const row: ArchRow = {
      ...PLA,
      met: true,
      exemption: { kind: 'approved', label: 'Výjimka udělena', sentOn: null },
    };
    const { container } = render(<ArchExemptionNote row={row} />);
    expect(container).toBeEmptyDOMElement();
    expect(exemptionChip(row)).toEqual({
      tone: 'success',
      key: 'registration.exemption.chipApproved',
    });
  });

  it('rejected sport: remove it and pick another sport', () => {
    const row: ArchRow = {
      ...PLA,
      exemption: { kind: 'rejected', label: 'Žádost zamítnuta', sentOn: null },
    };
    render(<ArchExemptionNote row={row} />);
    expect(
      screen.getByText(
        'Garant žádost zamítl. Ve frontě zůstáváš, ale jistější je vybrat jiný a tenhle odebrat.'
      )
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Vybrat jiný sport' }));
    expect(openRegistrationAdd).toHaveBeenCalled();
  });

  it('rejected subject of a faculty: pick another subject', () => {
    render(
      <ArchExemptionNote
        row={{
          ...PLA,
          faculty: 'PEF',
          exemption: { kind: 'rejected', label: 'Zamítnuto', sentOn: null },
        }}
      />
    );
    expect(screen.getByRole('button', { name: 'Vybrat jiný předmět' })).toBeInTheDocument();
  });

  it('an icon reIS does not know: as IS names it', () => {
    render(
      <ArchExemptionNote
        row={{ ...PLA, exemption: { kind: 'other', label: 'Něco nového', sysid: 'zadost-x' } }}
      />
    );
    expect(screen.getByText('IS: Něco nového')).toBeInTheDocument();
  });
});

describe('the žádost sheet (10b)', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });
  const draft = (over: object = {}) => ({
    code: 'PLA',
    name: 'Plavání',
    phase: 'ready',
    form: FORM,
    garant: 'Mgr. Jan Novák',
    message: '',
    ...over,
  });

  it('names the garant, asks why, and sends only with a reason', () => {
    withDraft(draft());
    render(<ExemptionSheet />);
    expect(screen.getByText('Požádat o výjimku: Plavání')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Žádost dostane garant předmětu (Mgr. Jan Novák) e-mailem. Schvaluje jen nutné případy.'
      )
    ).toBeInTheDocument();
    const send = screen.getByRole('button', { name: 'Odeslat žádost' });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Proč ho potřebuješ'), {
      target: { value: 'Jiný sport mi rozvrh nedovolí.' },
    });
    fireEvent.click(send);
    expect(sendExemptionRequest).toHaveBeenCalledWith('Jiný sport mi rozvrh nedovolí.');
  });

  it('without a garant name it still says who gets it', () => {
    withDraft(draft({ garant: null }));
    render(<ExemptionSheet />);
    expect(
      screen.getByText('Žádost dostane garant předmětu e-mailem. Schvaluje jen nutné případy.')
    ).toBeInTheDocument();
  });

  it('Zrušit closes it', () => {
    withDraft(draft());
    render(<ExemptionSheet />);
    fireEvent.click(screen.getByRole('button', { name: 'Zrušit' }));
    expect(closeExemption).toHaveBeenCalled();
  });

  it('IS offers no form: says so and sends nothing', () => {
    withDraft(draft({ phase: 'unavailable', form: null }));
    render(<ExemptionSheet />);
    expect(screen.getByText('IS teď žádost nenabízí. Zkus to v IS.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Odeslat žádost' })).toBeNull();
  });

  it('IS handed it back: its words', () => {
    withDraft(draft({ phase: 'notConfirmed', message: 'Chybí odůvodnění.' }));
    render(<ExemptionSheet />);
    expect(screen.getByText('IS žádost nepřijal: Chybí odůvodnění.')).toBeInTheDocument();
  });
});
