import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ArchExemptionNote } from '../ArchExemptionNote';
import { exemptionChip, withSent } from '../exemptionChip';
import { useAppStore } from '../../../../store/useAppStore';
import type { ArchRow } from '../../../../api/registration/types';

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

const openExemption = vi.fn(async () => {});
const openRegistrationAdd = vi.fn();

function withDraft(draft: object | null) {
  const s = useAppStore.getState();
  useAppStore.setState({
    language: 'cz',
    registration: { ...s.registration, exemption: draft },
    openExemption,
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
      // Rule 8: the limit, never the student's place in the queue.
      screen.getByText(
        'Za limitem 20: místa jsou plná. Požádej o výjimku, garant limit obvykle rozšíří.'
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

  it('a prerequisite the student takes now: one calm line, no IS words, no button', () => {
    const row = { ...PLA, reasons: ['Nesplněné prerekvizity: EBC-VWA.'] };
    render(<ArchExemptionNote row={row} prereq="Vývoj webových aplikací" />);
    expect(
      screen.getByText('Splníš, až uděláš Vývoj webových aplikací (máš ho teď).')
    ).toBeInTheDocument();
    expect(screen.queryByText(/^IS:/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Požádat o výjimku' })).toBeNull();
  });

  it('over its limit with no numbers in IS: still the way out', () => {
    render(<ArchExemptionNote row={{ ...PLA, limit: null, rank: null }} />);
    expect(
      screen.getByText(
        'Plno: kapacita je obsazená. Požádej o výjimku, garant limit obvykle rozšíří.'
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Požádat o výjimku' })).toBeInTheDocument();
  });

  it('red with no reason and no numbers: never a silent red row', () => {
    render(<ArchExemptionNote row={{ ...PLA, limit: null, rank: null, reasons: [] }} />);
    expect(screen.getByText('IS hlásí, že podmínky zápisu nejsou splněné.')).toBeInTheDocument();
  });

  it('sent in this run, no read since: not "Odesláno" (only IS says that), no second button', () => {
    const row = withSent(PLA, [{ code: 'PLA', at: 1 }]);
    expect(row.pending).toBe(true);
    expect(withSent(PLA, [{ code: 'LEZ', at: 1 }])).toBe(PLA);
    render(<ArchExemptionNote row={row} />);
    expect(
      screen.getByText(
        'Odeslání žádosti se nepodařilo ověřit. Před dalším pokusem zkontroluj stav v IS.'
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(/Odesláno/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Požádat o výjimku' })).toBeNull();
  });

  it('IS listed it after the POST: an older page saying "available" stays waiting', () => {
    const row = withSent(PLA, [{ code: 'PLA', at: Infinity, confirmed: true }]);
    expect(row.exemption?.kind).toBe('waiting');
    expect(exemptionChip(row)?.key).toBe('registration.exemption.chipWaiting');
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
