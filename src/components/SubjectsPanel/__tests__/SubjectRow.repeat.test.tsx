import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({
    t: (k: string, vars?: Record<string, unknown>) => (vars ? `${k}:${JSON.stringify(vars)}` : k),
    language: 'cs',
  }),
}));
vi.mock('@/hooks/ui/useCourseName', () => ({ useCourseName: (_c: string, n: string) => n }));
vi.mock('@/hooks/useTimeline', () => ({ useTimeline: () => null }));
vi.mock('@/hooks/data/useSpeculativeHover', () => ({
  useSpeculativeHover: () => ({ onMouseEnter: () => {}, onMouseLeave: () => {} }),
}));

import { SubjectRow } from '../SubjectRow';
import { useAppStore } from '@/store/useAppStore';
import type { SubjectStatus } from '@/types/studyPlan';

const base: SubjectStatus = {
  id: '123456',
  code: 'EBC-AOS',
  name: 'Architektura operačních systémů',
  credits: 6,
  type: 'P',
  isEnrolled: true,
  isFulfilled: false,
  enrollmentCount: 2,
  rawStatusText: 'ZAPSÁNO',
};

/**
 * The repeat chip had no test, and its tooltip said "2. zápis" on a third
 * enrolment too. It now reads IS's count through the helper the phone uses.
 */
describe('SubjectRow — repeat enrolment chip', () => {
  beforeEach(() => {
    useAppStore.setState({ gradeHistory: null });
  });
  const renderRow = (subject: SubjectStatus) =>
    render(<SubjectRow subject={subject} onOpenSubject={() => {}} onSearchSubject={() => {}} />);

  it("shows IS's count, with the count in its title", () => {
    renderRow({ ...base, enrollmentCount: 3 });
    const chip = screen.getByText('3x').closest('span');
    expect(chip).toHaveAttribute('title', 'subjects.repeatWarning:{"n":3}');
  });

  it('is gone once the subject is passed', () => {
    renderRow({ ...base, isEnrolled: false, isFulfilled: true });
    expect(screen.queryByText('2x')).toBeNull();
  });
});
