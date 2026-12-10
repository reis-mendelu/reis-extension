import type { SubjectStatus } from '../types/studyPlan';
import type { CourseGrade } from '../types/documents';
import { gradeBadge } from './gradeLookup';

type Row = Pick<SubjectStatus, 'enrollmentCount' | 'isEnrolled' | 'isFulfilled'>;

/**
 * IS's enrolment count for a subject taken again and not yet passed ("2x" in
 * the Studijní plán's Zapsán column), or null. Both trees draw it from here.
 */
export function repeatEnrolment(subject: Row): number | null {
  return subject.enrollmentCount >= 2 && !subject.isFulfilled ? subject.enrollmentCount : null;
}

/**
 * Which attempt a failing grade was, while the subject is still enrolled and
 * open: IS's own "Pokus" column, never a computed "attempts left". Null when
 * there is nothing unresolved or IS gave no attempt.
 */
export function unresolvedFailAttempt(subject: Row, grade: CourseGrade | null): number | null {
  const badge = gradeBadge(grade);
  const failed = badge?.kind === 'letter' && !badge.passed;
  if (!failed || !subject.isEnrolled || subject.isFulfilled) return null;
  return grade?.attempt ?? null;
}
