import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { StudyAveragesSection } from '../StudyAveragesSection';
import { useAppStore } from '../../../store/useAppStore';
import type { StudyStats } from '../../../types/studyPlan';

function makeStats(over: Partial<StudyStats> = {}): StudyStats {
  return {
    currentSemester: {
      enrolledCredits: 0,
      earnedCredits: 0,
      unearnedCredits: 0,
      completedSubjects: 0,
      gpa: 1.22,
      gpaWithFails: 1.22,
    },
    previousSemester: null,
    totalEarnedCredits: 0,
    creditsLastTwoPeriods: 0,
    repeatedSubjects: 0,
    registrationVouchersInitial: 0,
    registrationVouchersCurrent: 0,
    gpaTotal: 1.52,
    weightedGpaTotal: 1.53,
    ...over,
  };
}

describe('StudyAveragesSection', () => {
  beforeEach(() => {
    useAppStore.setState({ language: 'en' });
  });

  it('renders the three averages formatted with a Czech decimal comma', () => {
    render(<StudyAveragesSection studyStats={makeStats()} />);
    expect(screen.getByText('1,22')).toBeInTheDocument();
    expect(screen.getByText('1,52')).toBeInTheDocument();
    expect(screen.getByText('1,53')).toBeInTheDocument();
  });

  it('renders nothing when studyStats is null', () => {
    const { container } = render(<StudyAveragesSection studyStats={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing when all three averages are zero', () => {
    const stats = makeStats({
      currentSemester: {
        enrolledCredits: 0,
        earnedCredits: 0,
        unearnedCredits: 0,
        completedSubjects: 0,
        gpa: 0,
        gpaWithFails: 0,
      },
      gpaTotal: 0,
      weightedGpaTotal: 0,
    });
    const { container } = render(<StudyAveragesSection studyStats={stats} />);
    expect(container).toBeEmptyDOMElement();
  });

  // IS prints 0,00 for a semester with no grades yet (ČZU's replay, MENDELU at
  // the start of term). A row of "–" said nothing: it goes, the others stay.
  it('hides an average IS has no value for, and keeps the others', () => {
    const stats = makeStats({ gpaTotal: 0 });
    render(<StudyAveragesSection studyStats={stats} />);
    expect(screen.getByText('1,22')).toBeInTheDocument();
    expect(screen.getByText('1,53')).toBeInTheDocument();
    expect(screen.queryByText('–')).not.toBeInTheDocument();
    expect(screen.queryByText('Whole study')).not.toBeInTheDocument();
  });

  it('shows no dash in the collapsed header when this semester has no average yet', () => {
    const stats = makeStats({ currentSemester: { ...makeStats().currentSemester, gpa: 0 } });
    render(<StudyAveragesSection studyStats={stats} />);
    fireEvent.click(screen.getByRole('button', { expanded: true }));
    expect(screen.queryByText('–')).not.toBeInTheDocument();
  });
});
