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
function Picker({ onRemoveArch }: { onRemoveArch: (r: ArchRow) => void }) {
  const picks = useAppStore((st) => st.registration.picks);
  const arch = useAppStore((st) => st.registration.page?.arch ?? NONE);
  const chosen = useAppStore((st) => st.zameraniPicks);
  const summary = zameraniCards({
    zameranis,
    minimum: 2,
    offered,
    arch: new Set(arch.map((a) => a.code)),
    picks: new Set(picks.map((p) => p.code)),
    chosen: new Set(chosen ?? []),
    studyPlan,
    semester: 4,
  });
  return <ZameraniPicker summary={summary} arch={arch} onRemoveArch={onRemoveArch} />;
}
const NONE: ArchRow[] = [];
const archRow = { code: 'WGD', name: 'WGD name', required: false } as ArchRow;

const card = (name: string) =>
  screen.getAllByTestId('registration-zamerani-card').find((c) => c.textContent?.includes(name))!;
const codes = () => useAppStore.getState().registration.picks.map((p) => p.code);
const summary = () => screen.getByTestId('registration-zamerani-summary').textContent;

describe('zaměření are only a picker (Dominik 2026-12-10, rules 3, 4, 6)', () => {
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

  it('tapping a card adds only its subjects missing from IS, and it counts', () => {
    render(<Picker onRemoveArch={vi.fn()} />);
    fireEvent.click(within(card('Web')).getByRole('button', { pressed: false }));
    // WGD is in IS already: only WAF goes in.
    expect(codes()).toEqual(['WAF']);
    expect(summary()).toContain('Zaměření 1 ze 2');
  });

  it('a passed subject counts toward its card and is not added', () => {
    render(<Picker onRemoveArch={vi.fn()} />);
    fireEvent.click(within(card('Podnik')).getByRole('button', { pressed: false }));
    expect(codes()).toEqual(['PIS']);
    expect(within(card('Podnik')).getByText('splněno')).toBeInTheDocument();
  });

  it('unticking one subject makes the card "neúplné" and the count drops; nothing blocks', () => {
    render(<Picker onRemoveArch={vi.fn()} />);
    fireEvent.click(within(card('Mobil')).getByRole('button', { pressed: false }));
    expect(summary()).toContain('Zaměření 1 ze 2');
    fireEvent.click(within(card('Mobil')).getByRole('checkbox', { name: 'VI1 name' }));
    expect(codes()).toEqual(['VA1']);
    expect(within(card('Mobil')).getByText('neúplné')).toBeInTheDocument();
    expect(summary()).toContain('Zaměření 0 ze 2');
  });

  it('deselecting a card takes its waiting subjects away without asking', () => {
    render(<Picker onRemoveArch={vi.fn()} />);
    const header = () => within(card('Mobil')).getAllByRole('button')[0]!;
    fireEvent.click(header());
    expect(codes()).toEqual(['VA1', 'VI1']);
    fireEvent.click(header());
    expect(codes()).toEqual([]);
  });

  it('a subject in IS leaves only through the arch-removal confirm', () => {
    const onRemoveArch = vi.fn();
    render(<Picker onRemoveArch={onRemoveArch} />);
    fireEvent.click(within(card('Web')).getByRole('checkbox', { name: 'WGD name' }));
    expect(onRemoveArch).toHaveBeenCalledWith(archRow);
  });

  it('Zahraniční mobilita fills one slot with nothing registered now', () => {
    render(<Picker onRemoveArch={vi.fn()} />);
    const mobility = card('Zahraniční mobilita');
    expect(mobility.textContent).toContain('počítá se jako 1 zaměření · po výjezdu');
    expect(mobility.textContent).toContain('Teď nic neregistruješ.');
    fireEvent.click(within(mobility).getByRole('button', { pressed: false }));
    expect(codes()).toEqual([]);
    expect(summary()).toContain('Zaměření 1 ze 2');
  });
});
