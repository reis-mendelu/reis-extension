import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SemesterBlock, SubjectStatus } from '@/types/studyPlan';
import { SemesterSection } from '../SemesterSection';
import { GROUP_OPTIONS_PAGE } from '../GroupOptions';

// SubjectRow reads the store; a marker per row is all this test needs.
vi.mock('../SubjectRow', () => ({
  SubjectRow: ({ subject, compact }: { subject: SubjectStatus; compact?: boolean }) => (
    <div data-testid="row" data-compact={compact ? 'yes' : 'no'}>
      {subject.code}
    </div>
  ),
}));

const subject = (code: string, studied = true): SubjectStatus => ({
  id: code,
  code,
  name: `Předmět ${code}`,
  credits: 3,
  type: 'zk E',
  isEnrolled: studied,
  isFulfilled: false,
  enrollmentCount: studied ? 1 : 0,
  rawStatusText: studied ? 'ZAPSÁNO' : 'NEZAPSÁNO',
});

const renderBlock = (block: SemesterBlock) =>
  render(
    <SemesterSection
      block={block}
      open
      onToggle={() => {}}
      onOpenSubject={() => {}}
      onSearchSubject={() => {}}
    />
  );
const rows = () => screen.queryAllByTestId('row').map((r) => r.textContent);

describe("SemesterSection: a group's other options (VŠE's InSIS)", () => {
  it('lists the studied subjects and folds the options behind one button', async () => {
    renderBlock({
      title: 'Skupiny předmětů pro celý plán',
      isWholePlanPool: true,
      groups: [
        {
          name: 'Skupina předmětů povinně volitelných (min. 28 př.)',
          statusDescription: 'NESPLNĚNA chybí 9 předmětů',
          label: 'oP - Povinný předmět programu/oboru (t: 1)',
          subjects: [subject('5EN306')],
          options: [subject('5EN310', false), subject('5EN311', false)],
        },
      ],
    });
    expect(rows()).toEqual(['5EN306']);
    expect(screen.getByText('oP - Povinný předmět programu/oboru')).toBeTruthy();
    const toggle = screen.getByRole('button', { name: /\(2\)/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    await userEvent.click(toggle);
    expect(rows()).toEqual(['5EN306', '5EN310', '5EN311']);
    await userEvent.click(toggle);
    expect(rows()).toEqual(['5EN306']);
  });

  it('shows a group with nothing studied when it has options', () => {
    renderBlock({
      title: 'Skupiny předmětů pro celý plán',
      groups: [
        {
          name: 'Skupina předmětů volitelných',
          statusDescription: '',
          label: 'cTVS2 - Tělesná výchova - volitelné (t: 3)',
          subjects: [],
          options: [subject('TVSAER', false)],
        },
        { name: 'Skupina předmětů volitelných', statusDescription: '', subjects: [] },
      ],
    });
    expect(screen.getByText('cTVS2 - Tělesná výchova - volitelné')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /\(1\)/ })).toHaveLength(1);
    expect(rows()).toEqual([]);
  });

  it('renders a large catalogue a page at a time', async () => {
    const many = Array.from({ length: GROUP_OPTIONS_PAGE * 2 + 5 }, (_, i) =>
      subject(`OPT${i}`, false)
    );
    renderBlock({
      title: 'Skupiny předmětů pro celý plán',
      groups: [
        {
          name: 'Skupina předmětů volitelných',
          statusDescription: '',
          subjects: [],
          options: many,
        },
      ],
    });
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`\\(${many.length}\\)`) }));
    expect(rows()).toHaveLength(GROUP_OPTIONS_PAGE);
    await userEvent.click(
      screen.getByRole('button', { name: new RegExp(`\\(${many.length - GROUP_OPTIONS_PAGE}\\)`) })
    );
    expect(rows()).toHaveLength(GROUP_OPTIONS_PAGE * 2);
  });

  it('never draws options as past-semester failures once everything studied is passed', async () => {
    // Every studied subject fulfilled ⇒ the block reads as "past" and studied rows go
    // compact, where an unfulfilled subject is drawn red with an X. An option was never
    // attempted, so it must not take that look.
    renderBlock({
      title: 'Skupiny předmětů pro celý plán',
      groups: [
        {
          name: 'Skupina předmětů povinně volitelných (min. 18 kr.)',
          statusDescription: 'SPLNĚNA',
          subjects: [{ ...subject('2AJ323', false), isFulfilled: true, enrollmentCount: 1 }],
          options: [subject('2AJ509', false)],
        },
      ],
    });
    await userEvent.click(screen.getByRole('button', { name: /\(1\)/ }));
    const compact = screen
      .getAllByTestId('row')
      .map((r) => [r.textContent, r.getAttribute('data-compact')]);
    expect(compact).toEqual([
      ['2AJ323', 'yes'],
      ['2AJ509', 'no'],
    ]);
  });

  it('keeps the label of a lone group with no status text', () => {
    renderBlock({
      title: 'Skupiny předmětů pro celý plán',
      groups: [
        {
          name: 'Skupina předmětů volitelných',
          statusDescription: '',
          label: 'oJ1 - Jazykový předmět - první jazyk (t: 1)',
          subjects: [],
          options: [subject('2AJ211', false)],
        },
      ],
    });
    expect(screen.getByText('oJ1 - Jazykový předmět - první jazyk')).toBeTruthy();
  });

  it('leaves a MENDELU group (no options, no label) as it was', () => {
    renderBlock({
      title: '1. semestr',
      groups: [{ name: 'Povinné předměty', statusDescription: '', subjects: [subject('EBC-ALG')] }],
    });
    expect(rows()).toEqual(['EBC-ALG']);
    expect(screen.queryByRole('button', { name: /\(\d+\)/ })).toBeNull();
    // A lone group with no status and no label still has no header, as before.
    expect(screen.queryByText('Povinné předměty')).toBeNull();
  });
});
