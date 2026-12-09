import type { ArchRow, PlanGroup, PlanGroups, RegSubject } from '../../api/registration/types';
import type { StudyPlan, SubjectStatus } from '../../types/studyPlan';

/**
 * "Na N. semestr potřebuješ" (decision 2): one line per group IS sets for the
 * semester, counted from the arch and the waiting picks. IS prints no "chybí":
 * it is the group's minimum minus what is there.
 */
export interface GroupNeed {
  group: PlanGroup;
  index: number;
  /** Subjects or credits; null for a group with no minimum (compulsory, optional). */
  unit: 'subjects' | 'credits' | null;
  min: number | null;
  have: number;
  missing: number;
  /** Whole-plan group (decision 18): due now only in the plan's last semester. */
  dueNow: boolean;
  /** A subject the student is enrolled in now that will fill it ("nic nepřidávej"). */
  coveredByCurrent: string | null;
  /** Compulsory: what IS has not yet put in the arch. */
  compulsoryMissing: RegSubject[];
}

/** Whether a group stands only for zaměření rows the student cannot tick (B-OI main plan). */
export function isPlaceholderGroup(g: PlanGroup): boolean {
  return g.subjects.length === 0 && g.placeholderRows > 0;
}

function studyPlanGroupFor(group: PlanGroup, plan: StudyPlan | null): SubjectStatus[] {
  if (!plan) return [];
  const codes = new Set(group.subjects.map((s) => s.code));
  for (const block of plan.blocks) {
    if (!block.isWholePlanPool) continue;
    for (const g of block.groups) {
      if (g.subjects.some((s) => codes.has(s.code))) return g.subjects;
      if (group.minCount !== undefined && g.minCount === group.minCount && codes.size === 0) {
        return g.subjects;
      }
    }
  }
  return [];
}

export function lastSemester(plan: StudyPlan | null): number | null {
  if (!plan) return null;
  const n = plan.blocks.filter((b) => !b.isWholePlanPool).length;
  return n > 0 ? n : null;
}

export function computeNeeds(
  plan: PlanGroups,
  arch: ArchRow[],
  picks: RegSubject[],
  studyPlan: StudyPlan | null
): GroupNeed[] {
  const archCodes = new Set(arch.map((r) => r.code));
  const pickCodes = new Set(picks.map((p) => p.code));
  const last = lastSemester(studyPlan);
  return plan.groups
    .map((group, index) => ({ group, index }))
    .filter(({ group }) => !isPlaceholderGroup(group))
    .map(({ group, index }) => {
      const counted = group.subjects.filter((s) => archCodes.has(s.code) || pickCodes.has(s.code));
      let have =
        group.minCredits !== undefined
          ? counted.reduce((n, s) => n + s.credits, 0)
          : counted.length;
      let coveredByCurrent: string | null = null;
      let currentAmount = 0;
      if (group.wholePlan) {
        const own = studyPlanGroupFor(group, studyPlan);
        const done = own.filter(
          (s) => s.isFulfilled && !archCodes.has(s.code) && !pickCodes.has(s.code)
        );
        have +=
          group.minCredits !== undefined ? done.reduce((n, s) => n + s.credits, 0) : done.length;
        const current = own.filter((s) => s.isEnrolled && !s.isFulfilled);
        currentAmount =
          group.minCredits !== undefined
            ? current.reduce((n, s) => n + s.credits, 0)
            : current.length;
        coveredByCurrent = current.map((s) => s.name).join(', ') || null;
      }
      const min = group.minCount ?? group.minCredits ?? null;
      const unit =
        group.minCount !== undefined
          ? 'subjects'
          : group.minCredits !== undefined
            ? 'credits'
            : null;
      const compulsoryMissing =
        group.kind === 'required'
          ? group.subjects.filter((s) => !archCodes.has(s.code) && !pickCodes.has(s.code))
          : [];
      const missing =
        group.kind === 'required'
          ? compulsoryMissing.length
          : min !== null
            ? Math.max(0, min - have)
            : 0;
      return {
        group,
        index,
        unit,
        min,
        have,
        missing,
        dueNow: !group.wholePlan || (last !== null && plan.semester === last),
        // Only when what the student takes now fills the whole gap.
        coveredByCurrent: missing > 0 && currentAmount >= missing ? coveredByCurrent : null,
        compulsoryMissing,
      };
    });
}

/** What the bottom bar counts: groups due now still missing something. */
export function stillMissing(needs: GroupNeed[]): GroupNeed[] {
  return needs.filter((n) => n.missing > 0 && n.dueNow && !n.coveredByCurrent);
}
