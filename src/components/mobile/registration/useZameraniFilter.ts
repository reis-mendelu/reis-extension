import { useMemo } from 'react';
import { useStudyPlan } from '../../../hooks/useStudyPlan';
import { useZameraniPicks } from '../../SubjectsPanel/useZameraniPicks';
import { buildSubjectToZameranis } from '../../SubjectsPanel/utils';
import type { RegSubject } from '../../../api/registration/types';
import type { Zamerani } from '../../../types/studyPlan';

const NONE: Zamerani[] = [];

/**
 * The zaměření of the student's plan and the ones chosen, the same choice
 * Studijní plán stores (useZameraniPicks; IS does not record it). The
 * minimum is the plan's, else 2.
 */
export function useZameraniFilter() {
  const plan = useStudyPlan();
  const { effectivePicks } = useZameraniPicks();
  return useMemo(() => {
    const subjectTo = buildSubjectToZameranis(plan);
    const zameranis: Zamerani[] = plan?.zameranis ?? NONE;
    return {
      zameranis,
      minimum: plan?.zameraniMinimum ?? (zameranis.length ? 2 : 0),
      picks: effectivePicks,
      /** Whether a group's subjects belong to zaměření (its cards replace its list). */
      groupHasZamerani: (subjects: RegSubject[]) =>
        subjects.some((s) => (subjectTo.get(s.code) ?? []).length > 0),
    };
  }, [plan, effectivePicks]);
}
