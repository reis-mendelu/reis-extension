import { useStudyPlan } from '../../../hooks/useStudyPlan';
import { useAppStore } from '../../../store/useAppStore';
import type { ArchRow } from '../../../api/registration/types';
import { prereqInProgress, takingNow } from '../../../services/registration/prereqInProgress';

/**
 * For a red arch row: the prerequisite the student is taking now, or null.
 * IS's reasons are Czech (registrace.pl is read with lang=cz), so they are
 * matched against the Czech plan; the name shown is the app language's.
 */
export function usePrereqInProgress(): (row: ArchRow) => string | null {
  const cz = takingNow(useAppStore((s) => s.studyPlanDual?.cz ?? null));
  const shown = takingNow(useStudyPlan());
  return (row) => (row.met === false ? prereqInProgress(row.reasons, cz, shown) : null);
}
