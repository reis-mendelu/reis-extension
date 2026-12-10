import type { SubjectStatus } from '@/types/studyPlan';

/**
 * IS's own status word (NESPLNĚNO) under a subject's name, for a subject IS
 * says was enrolled before and is neither passed nor enrolled now: a failed
 * attempt not taken again. Verbatim from the Studijní plán's status cell.
 *
 * Only that case: a subject never enrolled reads NEZAPSÁNO, which a future
 * semester's row says by being there, and from `md:` up the row's badge shows
 * every status anyway. `className` lets the full row hide this from `md:` up,
 * where its badge takes over, while the compact row (past semesters, no badge
 * at any width) shows it everywhere.
 */
export function IsStatusLine({
  subject,
  className = '',
}: {
  subject: SubjectStatus;
  className?: string;
}) {
  const text = subject.rawStatusText?.trim();
  if (!text || subject.isFulfilled || subject.isEnrolled || subject.enrollmentCount < 1) {
    return null;
  }
  return (
    <span
      data-testid="subject-is-status"
      className={`mt-0.5 text-[11px] font-semibold leading-none ${className}`}
    >
      {text}
    </span>
  );
}
