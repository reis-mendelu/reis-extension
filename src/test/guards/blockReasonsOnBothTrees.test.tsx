import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, within } from '@testing-library/react';
import { OpenCard } from '../../components/mobile/screens/exams/OpenCard';
import { TermTile } from '../../components/TermTile';
import { ExamSectionCard } from '../../components/ExamPanel/ExamSectionCard';
import { useAppStore } from '../../store/useAppStore';
import type { ExamSection, ExamTerm } from '../../types/exams';

vi.mock('../../hooks/data/useWatchdog', () => ({
  useWatchdog: () => ({
    armed: false,
    firing: false,
    feedback: null,
    errorMessage: null,
    toggle: vi.fn(),
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() } }));

/**
 * IS's reason why a term cannot be taken ("Nemáš zápočet") is shown on both
 * trees (Dominik, 2026-12-10): the phone/iPad exam card and the extension's
 * term tile. Either half dropped leaves that platform's student opening IS.
 */
const NOW = new Date(2026, 11, 10, 12, 0);
const NO_CREDIT = 'Nemáte udělen úspěšný zápočet, proto se na termín nemůžete přihlásit.';
const ATTEMPTS = 'Nevyhovující typ termínu z důvodu nevhodného nebo vyčerpaného počtu pokusů.';

const term = (id: string, over: Partial<ExamTerm> = {}): ExamTerm => ({
  id,
  date: '07.01.2027',
  time: '18:00',
  capacity: { occupied: 0, total: 73, raw: '0/73' },
  registrationStart: '01.12.2026 09:00',
  registrationEnd: '06.01.2027 20:00',
  canRegisterNow: false,
  blockReasonUrl: `https://is.mendelu.cz/auth/student/terminy_seznam.pl?termin=${id};zobraz_duvod=1`,
  blockReasons: [NO_CREDIT],
  blockReasonsAt: NOW.getTime(),
  ...over,
});

const section = (terms: ExamTerm[]): ExamSection => ({
  id: 'EBC-PS-zk',
  name: 'Zkouška',
  type: 'exam',
  status: 'open',
  terms,
});

const phone = (s: ExamSection) =>
  render(
    <OpenCard
      row={{ section: s, subjectName: 'Počítačové sítě', sectionName: 'Zkouška' } as never}
      now={NOW}
      expanded
      onToggle={vi.fn()}
      isProcessing={false}
      onRegister={vi.fn()}
      accent="neutral"
    />
  );

describe("IS's reason is shown on both trees", () => {
  beforeEach(() => useAppStore.setState({ now: NOW, language: 'cz' }));
  afterEach(cleanup);

  it('phone: every term says its own reason, the header a lock, and no box (Dominik, 12. 12.)', () => {
    phone(section([term('1'), term('2'), term('3')]));
    expect(screen.queryByTestId('block-reason-box')).toBeNull();
    const rows = screen.getAllByTestId('term-block-reason');
    expect(rows).toHaveLength(3);
    for (const row of rows) expect(within(row).getByText('Nemáš zápočet')).toBeTruthy();
    expect(screen.getByTestId('exam-locked')).toBeTruthy();
    expect(screen.queryByText('Proč?')).toBeNull();
  });

  it('phone: a row with an extra reason says both', () => {
    phone(section([term('1'), term('2', { blockReasons: [NO_CREDIT, ATTEMPTS] })]));
    const rows = screen.getAllByTestId('term-block-reason');
    expect(rows).toHaveLength(2);
    expect(within(rows[1]!).getByText('Nemáš zápočet')).toBeTruthy();
    expect(within(rows[1]!).getByText('Jiný typ pokusu')).toBeTruthy();
  });

  it('phone: a shared sentence reIS has no short form for is said once, in the box', () => {
    const odd = 'Termín je vyhrazen pro jinou skupinu.';
    phone(section([term('1', { blockReasons: [odd] }), term('2', { blockReasons: [odd] })]));
    expect(screen.getByTestId('block-reason-box')).toBeTruthy();
    expect(screen.queryAllByTestId('term-unknown-reason')).toHaveLength(0);
  });

  it('phone: a known reason shared with an unknown sentence stays on every row', () => {
    const odd = 'Termín je vyhrazen pro jinou skupinu.';
    const both = { blockReasons: [NO_CREDIT, odd] };
    phone(section([term('1', both), term('2', both)]));
    const box = screen.getByTestId('block-reason-box');
    expect(within(box).queryByText(/zápočet/i)).toBeNull();
    const rows = screen.getAllByTestId('term-block-reason');
    expect(rows).toHaveLength(2);
    for (const row of rows) expect(within(row).getByText('Nemáš zápočet')).toBeTruthy();
  });

  it('phone: with no reason common to every term, each row says its own', () => {
    phone(section([term('1'), term('2', { blockReasons: [ATTEMPTS] })]));
    expect(screen.queryByTestId('block-reason-box')).toBeNull();
    expect(screen.getAllByTestId('term-block-reason')).toHaveLength(2);
  });

  it('phone: the header has its lock even when the terms are blocked for different reasons', () => {
    phone(section([term('1'), term('2', { blockReasons: [ATTEMPTS] })]));
    expect(screen.getByTestId('exam-locked')).toBeTruthy();
  });

  it("phone: a reason reIS could not read keeps IS's link", () => {
    phone(section([term('1', { blockReasons: undefined, blockReasonsAt: undefined })]));
    expect(screen.getByText('Proč?')).toBeTruthy();
  });

  it('extension: the tile says the reason instead of only linking to it', () => {
    const t = term('1');
    render(<TermTile term={t} section={section([t])} onSelect={vi.fn()} />);
    expect(screen.getAllByText('Nemáš zápočet').length).toBeGreaterThan(0);
    expect(screen.queryByText('Proč nedostupný?')).toBeNull();
  });

  it('extension: a section nothing can be taken in has a lock on its header', () => {
    const s1 = section([term('1'), term('2')]);
    render(
      <ExamSectionCard
        subject={{ id: 's', code: 'EBC-PS', name: 'Počítačové sítě', sections: [s1] } as never}
        section={s1}
        isExpanded={false}
        isProcessing={false}
        onToggleExpand={vi.fn()}
        onRegister={vi.fn()}
        onUnregister={vi.fn()}
      />
    );
    expect(screen.getByTestId('exam-locked')).toBeTruthy();
  });

  it('extension: a table_2 term with an unread reason says it cannot be taken, not UZAVŘENO', () => {
    const t = term('1', { blockReasons: undefined, blockReasonsAt: undefined });
    render(<TermTile term={t} section={section([t])} onSelect={vi.fn()} />);
    expect(screen.getAllByText('NELZE SE PŘIHLÁSIT').length).toBeGreaterThan(0);
    expect(screen.queryByText('UZAVŘENO')).toBeNull();
  });
});
