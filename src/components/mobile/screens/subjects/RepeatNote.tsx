import { useTranslation } from '../../../../hooks/useTranslation';
import { useCourseGrade } from '../../../../hooks/data/useCourseGrade';
import { useAppStore } from '../../../../store/useAppStore';
import { resolvePredmetId } from '../../../SubjectsPanel/resolvePredmetId';
import { repeatEnrolment, unresolvedFailAttempt } from '../../../../utils/subjectAttempt';
import type { SubjectStatus } from '../../../../types/studyPlan';

/**
 * Under the subject's name: IS's enrolment number on a repeat ("2. zápis") and
 * which attempt a failing grade was ("2. pokus"), the two facts the extension's
 * row (SubjectsPanel/SubjectRow) carries. Words rather than the extension's
 * "2x" with a tooltip: nothing reveals a tooltip on a touch screen.
 *
 * Renders nothing on the common row, so that row is unchanged.
 */
export function RepeatNote({ subject }: { subject: SubjectStatus }) {
  const { t } = useTranslation();
  const successRate = useAppStore((s) => s.successRates[subject.code]);
  // The extension's id resolution, so the same grade is found on both trees.
  const grade = useCourseGrade(subject.id || resolvePredmetId(successRate) || '', subject.code);
  const repeat = repeatEnrolment(subject);
  const attempt = unresolvedFailAttempt(subject, grade);
  if (repeat == null && attempt == null) return null;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {repeat != null && (
        <span
          data-testid="subject-repeat"
          className="rounded bg-error/10 px-1.5 py-0.5 text-xs font-semibold text-[var(--tone-error)]"
        >
          {t('subjects.repeatWarning', { n: repeat })}
        </span>
      )}
      {attempt != null && (
        <span
          data-testid="subject-attempt"
          className="text-xs font-medium text-[var(--tone-error)]"
        >
          {t('subjects.grade.attempt', { n: attempt })}
        </span>
      )}
    </span>
  );
}
