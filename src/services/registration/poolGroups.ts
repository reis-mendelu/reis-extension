import type { PlanGroup } from '../../api/registration/types';
import type { StudyPlan, SubjectGroup, SubjectStatus } from '../../types/studyPlan';

/**
 * Each whole-plan group of registrace.pl matched to its group in the
 * Studijní plán's whole-plan pool, which says what is already done. By a
 * shared subject first; a group listing no subject falls back to an equal
 * minimum. A pool group is claimed once, so two groups that both say
 * "(min. 1 př.)" never count the same done subjects twice.
 */
export function poolGroupsFor(
  groups: PlanGroup[],
  plan: StudyPlan | null
): Map<number, SubjectStatus[]> {
  const out = new Map<number, SubjectStatus[]>();
  if (!plan) return out;
  const pool: SubjectGroup[] = plan.blocks
    .filter((b) => b.isWholePlanPool)
    .flatMap((b) => b.groups);
  const claimed = new Set<SubjectGroup>();
  // A group of zaměření placeholders only is not shown, so it claims nothing.
  const real = (g: PlanGroup) => g.wholePlan && !(g.subjects.length === 0 && g.placeholderRows > 0);
  const claim = (index: number, g: SubjectGroup | undefined) => {
    if (!g) return;
    claimed.add(g);
    out.set(index, g.subjects);
  };
  groups.forEach((group, index) => {
    if (!real(group) || group.subjects.length === 0) return;
    const codes = new Set(group.subjects.map((s) => s.code));
    claim(
      index,
      pool.find((g) => !claimed.has(g) && g.subjects.some((s) => codes.has(s.code)))
    );
  });
  groups.forEach((group, index) => {
    if (!real(group) || group.subjects.length > 0 || group.minCount === undefined) return;
    claim(
      index,
      pool.find((g) => !claimed.has(g) && g.minCount === group.minCount)
    );
  });
  return out;
}
