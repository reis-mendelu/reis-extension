import { useStudyPlan } from '../../../hooks/useStudyPlan';
import type { ArchRow } from '../../../api/registration/types';
import { prereqInProgress, takingNow } from '../../../services/registration/prereqInProgress';

/** For a red arch row: the prerequisite the student is taking now, or null. */
export function usePrereqInProgress(): (row: ArchRow) => string | null {
  const now = takingNow(useStudyPlan());
  return (row) => (row.met === false ? prereqInProgress(row.reasons, now) : null);
}
