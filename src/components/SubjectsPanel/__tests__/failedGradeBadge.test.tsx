import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/hooks/ui/useCourseName', () => ({ useCourseName: (_c: string, n: string) => n }));
vi.mock('../../../hooks/ui/useCourseName', () => ({
  useCourseName: (_c: string, n: string) => n,
}));
vi.mock('@/hooks/useTimeline', () => ({ useTimeline: () => null }));
vi.mock('@/hooks/data/useSpeculativeHover', () => ({
  useSpeculativeHover: () => ({ onMouseEnter: () => {}, onMouseLeave: () => {} }),
}));

import { SubjectRow } from '../SubjectRow';
import { SemesterRow } from '../../mobile/screens/subjects/SemesterRow';
import { useAppStore } from '@/store/useAppStore';
import type { SubjectStatus } from '@/types/studyPlan';

const subject: SubjectStatus = {
  id: '123456',
  code: 'EBC-OT',
  name: 'Odborná terminologie',
  credits: 2,
  type: 'Záp',
  isEnrolled: true,
  isFulfilled: false,
  fulfillmentDate: '',
  enrollmentCount: 1,
  rawStatusText: '',
};

const withGrade = (gradeText: string) =>
  useAppStore.setState({
    language: 'cz',
    gradeHistory: {
      grades: [
        {
          predmetId: '123456',
          courseCode: 'EBC-OT',
          courseName: 'Odborná terminologie',
          gradeLetter: '',
          gradeText,
          attempt: 1,
          date: '15.12.2026',
        },
      ],
    },
    successRates: {},
  } as never);

/**
 * A failed zápočet or zakončení is IS saying "no". Before, "nezapočteno (zap)"
 * read as ZAP in green, and a letterless failure showed nothing, which looks
 * like "not graded yet". Both trees use gradeBadge, so both are checked.
 */
describe('failed letterless grade, on both trees', () => {
  beforeEach(() => withGrade('nezapočteno (zap)'));

  it('extension: a failed zápočet is NEZAP in red, never ZAP', () => {
    render(<SubjectRow subject={subject} onOpenSubject={() => {}} onSearchSubject={() => {}} />);
    const chip = screen.getByText('NEZAP');
    expect(chip.className).toContain('text-error');
    expect(screen.queryByText('ZAP')).toBeNull();
  });

  it('phone: a failed zápočet is NEZAP in red, never ZAP', () => {
    render(<SemesterRow subject={subject} onOpenSubject={() => {}} />);
    const chip = screen.getByText('NEZAP');
    expect(chip.className).toContain('text-error');
    expect(screen.queryByText('ZAP')).toBeNull();
  });

  it('both: a failed zakončení is NEZAK in red', () => {
    withGrade('neúspěšně absolvován (zak)');
    render(<SubjectRow subject={subject} onOpenSubject={() => {}} onSearchSubject={() => {}} />);
    render(<SemesterRow subject={subject} onOpenSubject={() => {}} />);
    const chips = screen.getAllByText('NEZAK');
    expect(chips).toHaveLength(2);
    for (const c of chips) expect(c.className).toContain('text-error');
  });

  it('both: a failure without a kind shows IS’s own word in red', () => {
    withGrade('neabsolvováno');
    render(<SubjectRow subject={subject} onOpenSubject={() => {}} onSearchSubject={() => {}} />);
    render(<SemesterRow subject={subject} onOpenSubject={() => {}} />);
    const chips = screen.getAllByText('neabsolvováno');
    expect(chips).toHaveLength(2);
    for (const c of chips) expect(c.className).toContain('text-error');
  });
});
