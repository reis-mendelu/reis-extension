import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SemesterRow } from '../SemesterRow';
import { useAppStore } from '../../../../../store/useAppStore';
import type { SubjectStatus } from '../../../../../types/studyPlan';
import type { GradeHistory } from '../../../../../types/documents';

function subj(over: Partial<SubjectStatus> = {}): SubjectStatus {
  return {
    id: '123456',
    code: 'EBC-AOS',
    name: 'Architektura operačních systémů',
    credits: 6,
    type: 'zk',
    isEnrolled: true,
    isFulfilled: false,
    enrollmentCount: 1,
    rawStatusText: 'ZAPSÁNO',
    ...over,
  };
}

function seedGrade(gradeLetter: string, attempt: number | null) {
  const history: GradeHistory = {
    studium: 's1',
    fetchedAt: new Date().toISOString(),
    grades: [
      {
        period: 'ZS 2026/2027',
        predmetId: '123456',
        courseCode: undefined,
        courseName: 'x',
        examType: 'zk',
        attempt,
        gradeText: `text (${gradeLetter})`,
        gradeLetter,
        credits: 6,
      },
    ],
  };
  useAppStore.setState({ gradeHistory: history });
}

/**
 * The phone's Předměty row now says what the extension's has always said: a
 * second enrolment, and which attempt a failing grade was. A student on their
 * last attempt could not see it on the phone.
 */
describe('SemesterRow: repeat enrolment and attempt', () => {
  beforeEach(() => {
    useAppStore.setState({ gradeHistory: null, successRates: {} } as never);
  });

  it("shows IS's enrolment number on a second enrolment", () => {
    render(<SemesterRow subject={subj({ enrollmentCount: 2 })} onOpenSubject={() => {}} />);
    expect(screen.getByTestId('subject-repeat')).toHaveTextContent('2. zápis');
  });

  it('says the third enrolment is the third, not the second', () => {
    render(<SemesterRow subject={subj({ enrollmentCount: 3 })} onOpenSubject={() => {}} />);
    expect(screen.getByTestId('subject-repeat')).toHaveTextContent('3. zápis');
  });

  it('shows which attempt an F was while the subject is open', () => {
    seedGrade('F', 2);
    render(<SemesterRow subject={subj()} onOpenSubject={() => {}} />);
    expect(screen.getByTestId('subject-attempt')).toHaveTextContent('2. pokus');
  });

  it('shows neither on a first enrolment without a failing grade', () => {
    seedGrade('A', 1);
    render(<SemesterRow subject={subj()} onOpenSubject={() => {}} />);
    expect(screen.queryByTestId('subject-repeat')).toBeNull();
    expect(screen.queryByTestId('subject-attempt')).toBeNull();
  });
});
