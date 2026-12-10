import { describe, expect, it } from 'vitest';
import { repeatEnrolment, unresolvedFailAttempt } from '../subjectAttempt';
import type { SubjectStatus } from '../../types/studyPlan';
import type { CourseGrade } from '../../types/documents';

const subject = (over: Partial<SubjectStatus> = {}): SubjectStatus => ({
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
});

const grade = (gradeLetter: string, attempt: number | null): CourseGrade => ({
  period: 'ZS 2025/2026',
  predmetId: '123456',
  courseCode: undefined,
  courseName: 'x',
  examType: 'zk',
  attempt,
  gradeText: `text (${gradeLetter})`,
  gradeLetter,
  credits: 6,
});

/**
 * The two facts the extension's subject row has always carried and the phone's
 * did not: IS's enrolment count ("2x") and which attempt a failing grade was.
 * One helper, so both trees say the same thing about the same row.
 */
describe('repeatEnrolment', () => {
  it("is IS's count for a subject enrolled a second time and not passed", () => {
    expect(repeatEnrolment(subject({ enrollmentCount: 2 }))).toBe(2);
    expect(repeatEnrolment(subject({ enrollmentCount: 3 }))).toBe(3);
  });
  it('is nothing for a first enrolment or a passed subject', () => {
    expect(repeatEnrolment(subject({ enrollmentCount: 1 }))).toBeNull();
    expect(repeatEnrolment(subject({ enrollmentCount: 2, isFulfilled: true }))).toBeNull();
  });
});

describe('unresolvedFailAttempt', () => {
  it('is the attempt of an F on a subject still enrolled and open', () => {
    expect(unresolvedFailAttempt(subject(), grade('F', 2))).toBe(2);
  });
  // A letterless failure IS words ("nezapočteno (zap)") counts as a fail too,
  // the same rule as the red badge (isFailedBadge).
  it('is the attempt of a worded failure as well', () => {
    const nezap = { ...grade('', 3), gradeText: 'nezapočteno (zap)' };
    expect(unresolvedFailAttempt(subject(), nezap)).toBe(3);
  });
  it('is nothing for a pass, a closed subject, or a grade IS gives no attempt for', () => {
    expect(unresolvedFailAttempt(subject(), grade('A', 2))).toBeNull();
    expect(unresolvedFailAttempt(subject({ isFulfilled: true }), grade('F', 2))).toBeNull();
    expect(unresolvedFailAttempt(subject({ isEnrolled: false }), grade('F', 2))).toBeNull();
    expect(unresolvedFailAttempt(subject(), grade('F', null))).toBeNull();
    expect(unresolvedFailAttempt(subject(), null)).toBeNull();
  });
});
