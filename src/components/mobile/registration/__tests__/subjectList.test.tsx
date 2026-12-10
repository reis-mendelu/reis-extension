import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { SubjectList } from '../SubjectList';
import { useAppStore } from '../../../../store/useAppStore';
import type { ArchRow } from '../../../../api/registration/types';

const row = (code: string, name: string, patch: Partial<ArchRow> = {}): ArchRow => ({
  code,
  name,
  subjectId: code,
  faculty: 'PEF',
  required: false,
  credits: 5,
  insertedAt: '',
  limit: 40,
  rank: 12,
  rowId: `r-${code}`,
  met: true,
  reasons: [],
  exemption: null,
  ...patch,
});
const over = { rank: 52, met: false, reasons: ['Překročen limit přihlášených.'] };
const ROWS = [
  row('AND', 'Android 1', { ...over, exemption: { kind: 'rejected', label: '', sentOn: null } }),
  row('IOS', 'iOS 1', { ...over, exemption: { kind: 'waiting', label: '', sentOn: null } }),
  row('WGD', 'Webová grafika'),
  row('PLA', 'Plavání', { faculty: 'CSA', credits: 0 }),
  row('KRED', 'Kredit za sport', { faculty: 'CSA', credits: 1 }),
];

describe('Tvé předměty (P4a, P4b)', () => {
  const openAdd = vi.fn();
  beforeEach(() => {
    useAppStore.setState({ language: 'cz', openRegistrationAdd: openAdd } as never);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });
  const show = (onRemove = vi.fn()) =>
    render(
      <SubjectList
        title="Tvé předměty"
        rows={ROWS}
        onRemove={onRemove}
        groupOf={(code) => (code === 'AND' ? 1 : null)}
      />
    );

  it('a row whose IS state reIS cannot read gets no "✓ v IS"', () => {
    render(
      <SubjectList
        title="Tvé předměty"
        rows={[row('ZZZ', 'Neznámý stav', { met: null })]}
        onRemove={vi.fn()}
        groupOf={() => null}
      />
    );
    const unknown = screen.getByTestId('registration-arch-row');
    expect(within(unknown).queryByText('v IS')).toBeNull();
    expect(within(unknown).getByRole('button', { name: 'Odebrat' })).toBeInTheDocument();
  });

  it('never shows a place in the queue (rule 8)', () => {
    show();
    expect(screen.queryByText(/52|12\./)).toBeNull();
    expect(screen.getByText('Za limitem 40')).toBeInTheDocument();
  });

  it('a refused žádost alone gets Vybrat jiný and Odebrat; Odebrat goes through the confirm (rule 7)', () => {
    const onRemove = vi.fn();
    show(onRemove);
    expect(screen.getAllByRole('button', { name: 'Vybrat jiný' })).toHaveLength(1);
    const rows = screen.getAllByTestId('registration-arch-row');
    const android = rows[0]!;
    expect(within(android).getByText('zamítnuto')).toBeInTheDocument();
    fireEvent.click(within(android).getByRole('button', { name: 'Vybrat jiný' }));
    expect(openAdd).toHaveBeenCalledWith(1);
    fireEvent.click(within(android).getByRole('button', { name: 'Odebrat' }));
    expect(onRemove).toHaveBeenCalledWith(ROWS[0]);
  });

  it('the sport credit is "+1 kr." on its sport, not a row of its own', () => {
    show();
    expect(screen.queryByText('Kredit za sport')).toBeNull();
    expect(screen.getByText('+1 kr.')).toBeInTheDocument();
  });
});
