import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { StudyPlan, SubjectStatus } from '@/types/studyPlan';

vi.mock('../SubjectRow', () => ({
  SubjectRow: ({ subject }: { subject: { code: string } }) => <div>{subject.code}</div>,
}));

import { EnrolledNowSection } from '../EnrolledNowSection';

const enrolled = (code: string): SubjectStatus => ({
  id: '',
  code,
  name: code,
  credits: 6,
  type: 'zk E',
  isEnrolled: true,
  isFulfilled: false,
  enrollmentCount: 1,
  rawStatusText: 'ZAPSÁNO',
});

const plan = (blocks: { title: string; codes: string[] }[]) =>
  ({
    title: 'Study Plan',
    isFulfilled: false,
    creditsAcquired: 0,
    creditsRequired: 180,
    blocks: blocks.map(({ title, codes }) => ({
      title,
      groups: [{ name: 'Povinné', statusDescription: '', subjects: codes.map(enrolled) }],
    })),
  }) as unknown as StudyPlan;

const renderPlan = (p: StudyPlan) =>
  render(<EnrolledNowSection plan={p} onOpenSubject={vi.fn()} onSearchSubject={vi.fn()} />);

/**
 * VŠE's InSIS lays the plan out by groups for the whole plan: no semester is
 * printed anywhere on the page (studijni-povinnosti.vse fixtures), so every row
 * of "Aktuálně zapsáno" said "–" where the semester goes.
 */
describe('EnrolledNowSection: the semester column', () => {
  it('has no semester column when IS gives no semester for any row (VŠE)', () => {
    renderPlan(plan([{ title: 'Skupiny předmětů pro celý plán', codes: ['5EN306', '4IT101'] }]));
    expect(screen.getByText('5EN306')).toBeTruthy();
    expect(screen.queryByText('–')).toBeNull();
    expect(screen.queryByTestId('enrolled-sem')).toBeNull();
  });

  it('keeps the column, blank where a row has no semester (MENDELU whole-plan pool)', () => {
    renderPlan(
      plan([
        { title: '3. semestr ZS 2026/2027', codes: ['EBC-MAT'] },
        { title: 'Skupiny předmětů pro celý plán', codes: ['EBC-TV'] },
      ])
    );
    const cells = screen.getAllByTestId('enrolled-sem').map((c) => c.textContent);
    expect(cells).toEqual(['3. sem.', '']);
    expect(screen.queryByText('–')).toBeNull();
  });
});
