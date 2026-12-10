import type { ArchRow, PlanGroup, PlanGroups, RegSubject } from '../../api/registration/types';
import type { StudyPlan, SubjectStatus } from '../../types/studyPlan';
import { poolGroupsFor } from './poolGroups';

/**
 * "Na N. semestr potřebuješ" (decision 2): one line per group IS sets for the
 * semester, counted from the arch and the waiting picks. IS prints no "chybí":
 * it is the group's minimum minus what is there.
 */
export interface GroupNeed {
  group: PlanGroup;
  index: number;
  /**
   * Subjects or credits; null for a group with no minimum (compulsory, optional).
   * `zamerani`: the zaměření group, counted in whole zaměření (`withZamerani`).
   */
  unit: 'subjects' | 'credits' | 'zamerani' | null;
  min: number | null;
  have: number;
  /** Of `have`: registered, or done in an earlier semester (whole-plan groups). */
  done: number;
  /** Of `have`: the student's own waiting picks. */
  picked: number;
  missing: number;
  /** Whole-plan group (decision 18): due now only in the plan's last semester. */
  dueNow: boolean;
  /**
   * The chip (mockup rows 5–7): `met` nothing missing without the student's
   * picks (collapsed), `ok` met with them, `short` a semester group still
   * missing (amber), `later` a whole-plan group not due yet (grey), `urgent` a
   * whole-plan group due this, the last, semester (red), or one a current
   * subject will fill. Null: an optional group with no minimum.
   */
  tone: 'met' | 'ok' | 'short' | 'later' | 'urgent' | null;
  /** 1, 2… when more than one whole-plan group is listed ("· skupina 1"); else null. */
  wholeOrdinal: number | null;
  /** A subject the student is enrolled in now that will fill it ("nic nepřidávej"). */
  coveredByCurrent: string | null;
  /** Compulsory: what IS has not yet put in the arch. */
  compulsoryMissing: RegSubject[];
}

/** Whether a group stands only for zaměření rows the student cannot tick (B-OI main plan). */
export function isPlaceholderGroup(g: PlanGroup): boolean {
  return g.subjects.length === 0 && g.placeholderRows > 0;
}

export function lastSemester(plan: StudyPlan | null): number | null {
  if (!plan) return null;
  const n = plan.blocks.filter((b) => !b.isWholePlanPool).length;
  return n > 0 ? n : null;
}

const amount = (credits: boolean, list: { credits: number }[]) =>
  credits ? list.reduce((n, s) => n + s.credits, 0) : list.length;

function toneOf(need: Omit<GroupNeed, 'tone' | 'wholeOrdinal'>): GroupNeed['tone'] {
  if (need.group.kind === 'required') return need.missing > 0 ? 'short' : 'met';
  // No minimum: an optional group is "nepovinné"; anything else asks nothing.
  if (need.min === null) return need.group.kind === 'optional' ? null : 'met';
  if (need.missing === 0) return need.done >= need.min ? 'met' : 'ok';
  if (!need.group.wholePlan) return 'short';
  return need.dueNow ? 'urgent' : 'later';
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
  const pools = poolGroupsFor(plan.groups, studyPlan);
  const wholeCount = plan.groups.filter((g) => g.wholePlan && !isPlaceholderGroup(g)).length;
  let wholeSeen = 0;
  return plan.groups
    .map((group, index) => ({ group, index }))
    .filter(({ group }) => !isPlaceholderGroup(group))
    .map(({ group, index }) => {
      const credits = group.minCredits !== undefined;
      let done = amount(
        credits,
        group.subjects.filter((s) => archCodes.has(s.code))
      );
      const picked = amount(
        credits,
        group.subjects.filter((s) => pickCodes.has(s.code) && !archCodes.has(s.code))
      );
      let coveredByCurrent: string | null = null;
      let currentAmount = 0;
      if (group.wholePlan) {
        const own: SubjectStatus[] = pools.get(index) ?? [];
        done += amount(
          credits,
          own.filter((s) => s.isFulfilled && !archCodes.has(s.code) && !pickCodes.has(s.code))
        );
        const current = own.filter((s) => s.isEnrolled && !s.isFulfilled);
        currentAmount = amount(credits, current);
        coveredByCurrent = current.map((s) => s.name).join(', ') || null;
      }
      const have = done + picked;
      const min = group.minCount ?? group.minCredits ?? null;
      const unit = group.minCount !== undefined ? 'subjects' : credits ? 'credits' : null;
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
      const need = {
        group,
        index,
        unit,
        min,
        have,
        done,
        picked,
        missing,
        dueNow: !group.wholePlan || (last !== null && plan.semester === last),
        // Only when what the student takes now fills the whole gap.
        coveredByCurrent: missing > 0 && currentAmount >= missing ? coveredByCurrent : null,
        compulsoryMissing,
      } as const;
      if (group.wholePlan) wholeSeen += 1;
      return {
        ...need,
        // Covered by a subject taken now: not met yet, nothing to add (grey).
        tone: need.coveredByCurrent ? 'later' : toneOf(need),
        wholeOrdinal: group.wholePlan && wholeCount > 1 ? wholeSeen : null,
      };
    });
}

/** What the bottom bar counts: groups due now still missing something. */
export function stillMissing(needs: GroupNeed[]): GroupNeed[] {
  return needs.filter((n) => n.missing > 0 && n.dueNow && !n.coveredByCurrent);
}
