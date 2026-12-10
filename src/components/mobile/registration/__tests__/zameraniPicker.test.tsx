import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ZameraniPicker } from '../ZameraniPicker';
import { useAppStore } from '../../../../store/useAppStore';
import { initialRegistrationState } from '../../../../store/slices/registration/registrationTypes';
import { zameraniCards } from '../../../../services/registration/zameraniCards';
import type { ArchRow, RegSubject } from '../../../../api/registration/types';
import type { StudyPlan } from '../../../../types/studyPlan';

vi.mock('../../../../services/storage', () => ({
  IndexedDBService: { get: vi.fn(async () => null), set: vi.fn(async () => undefined) },
}));

const s = (code: string, credits = 5): RegSubject => ({
  subjectId: code,
  addValue: code,
  code,
  name: `${code} name`,
  faculty: 'PEF',
  credits,
});
const offered = [s('WAF'), s('WGD'), s('VA1'), s('VI1'), s('EKON'), s('PIS'), s('UP03', 0)];
const ref = (code: string) => ({ code, name: `${code} name` });
const studyPlan = {
  blocks: [
    {
      title: '2. semestr',
      groups: [
        {
          name: '',
          statusDescription: '',
          subjects: [{ code: 'EKON', name: 'EKON name', isFulfilled: true }],
        },
      ],
    },
  ],
} as unknown as StudyPlan;
const zameranis = [
  { name: 'Zaměření: Web', subjects: [ref('WAF'), ref('WGD')] },
  { name: 'Zaměření: Mobil', subjects: [ref('VA1'), ref('VI1')] },
  { name: 'Zaměření: Podnik', subjects: [ref('EKON'), ref('PIS')] },
  {
    name: 'Zaměření: Zahraniční mobilita',
    subjects: [{ code: 'EXA-UP03', name: 'Uznaný předmět ze zahraničního výjezdu' }],
  },
];

/** The picker over the real store, as the group screen draws it. */
function Picker() {
  const picks = useAppStore((st) => st.registration.picks);
  const arch = useAppStore((st) => st.registration.page?.arch ?? NONE);
  const chosen = useAppStore((st) => st.zameraniPicks);
  const cards = zameraniCards({
    zameranis,
    offered,
    arch: new Set(arch.map((a) => a.code)),
    picks: new Set(picks.map((p) => p.code)),
    chosen: new Set(chosen ?? []),
    studyPlan,
    semester: 4,
  });
  return <ZameraniPicker cards={cards} />;
}
const NONE: ArchRow[] = [];
const archRow = { code: 'WGD', name: 'WGD name', required: false, rowId: 'r-WGD' } as ArchRow;

const card = (name: string) =>
  screen.getAllByTestId('registration-zamerani-card').find((c) => c.textContent?.includes(name))!;
const codes = () => useAppStore.getState().registration.picks.map((p) => p.code);

describe('zaměření only help find subjects (rules 3, 6; a tap never adds)', () => {
  beforeEach(() => {
    useAppStore.setState({
      language: 'cz',
      zameraniPicks: [],
      registration: {
        ...initialRegistrationState,
        page: { windows: [], arch: [archRow], messages: [], predaneObdobi: '' },
      },
    } as never);
  });
  afterEach(cleanup);

  it('tapping a card selects it and adds nothing', () => {
    render(<Picker />);
    fireEvent.click(within(card('Mobil')).getByRole('button', { pressed: false }));
    expect(codes()).toEqual([]);
    expect(card('Mobil').dataset.chosen).toBe('true');
  });

  it('each subject is added only with its own Přidat', () => {
    render(<Picker />);
    const row = within(card('Web'));
    // WGD is in IS already: it says Odebrat, only WAF offers Přidat.
    expect(row.getAllByRole('button', { name: 'Přidat' })).toHaveLength(1);
    fireEvent.click(row.getByRole('button', { name: 'Přidat' }));
    expect(codes()).toEqual(['WAF']);
  });

  it('"Přidat zbývající" on a chosen card adds only what is missing', () => {
    render(<Picker />);
    fireEvent.click(within(card('Mobil')).getByRole('button', { pressed: false }));
    fireEvent.click(within(card('Mobil')).getByRole('button', { name: 'Přidat zbývající 2' }));
    expect(codes()).toEqual(['VA1', 'VI1']);
  });

  it('deselecting a card removes nothing', () => {
    useAppStore.setState({ zameraniPicks: ['mobil'] } as never);
    render(<Picker />);
    fireEvent.click(within(card('Mobil')).getByRole('button', { name: 'Přidat zbývající 2' }));
    fireEvent.click(within(card('Mobil')).getByRole('button', { pressed: true }));
    expect(codes()).toEqual(['VA1', 'VI1']);
  });

  it('a passed subject shows splněno and offers no Přidat', () => {
    render(<Picker />);
    expect(within(card('Podnik')).getByText('splněno')).toBeInTheDocument();
    expect(within(card('Podnik')).getAllByRole('button', { name: 'Přidat' })).toHaveLength(1);
  });

  it('a subject in IS leaves only through the removal confirm', () => {
    render(<Picker />);
    fireEvent.click(within(card('Web')).getByRole('button', { name: 'Odebrat' }));
    expect(screen.getByTestId('registration-remove-confirm')).toBeInTheDocument();
    expect(useAppStore.getState().registration.page?.arch).toHaveLength(1);
  });

  it('Zahraniční mobilita has nothing to register now', () => {
    render(<Picker />);
    const mobility = card('Zahraniční mobilita');
    expect(mobility.textContent).toContain('Teď nic neregistruješ.');
    fireEvent.click(within(mobility).getByRole('button', { pressed: false }));
    expect(codes()).toEqual([]);
  });
});
