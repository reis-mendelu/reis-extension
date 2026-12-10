import type { ArchRow, PlanGroup, PlanGroups, RegSubject } from '../../api/registration/types';
import type { StudyPlan, SubjectStatus } from '../../types/studyPlan';
import { isGroupsFor, isMissingOf } from './isGroupStatus';

/**
 * "Na N. semestr potřebuješ" (decision 2): one line per group IS sets for the
 * semester. What is missing is IS's own number, the Studijní plán's "chybí N"
 * for that group (`isGroupStatus.ts`), less what is on its way: the group's
 * subjects in the arch or waiting to be sent. reIS never counts a group itself.
 * Where IS gives no number (no plan, no matching group, a line reIS cannot
 * read) the group is `known: false` and nothing is said about it.
 */
export interface GroupNeed {
  group: PlanGroup;
  index: number;
  /** Subjects or credits; null when IS gives no number, or none is asked (compulsory). */
  unit: 'subjects' | 'credits' | null;
  /** The minimum in IS's heading ("min. 4 př."); null when it has none or the number is unknown. */
  min: number | null;
  have: number;
  /** Of `have`: passed (as IS counts them) or registered. */
  done: number;
  /** Of `have`: the student's own waiting picks. */
  picked: number;
  missing: number;
  /** Whether IS gave a number for the group: false, nothing is shown about it. */
  known: boolean;
  /** Whole-plan group (decision 18): due now only in the plan's last semester. */
  dueNow: boolean;
  /**
   * The chip: `met` nothing missing without the student's picks (collapsed),
   * `ok` met with them, `short` a semester group still missing (amber),
   * `later` a whole-plan group not due yet (grey), `urgent` a whole-plan group
   * due this, the last, semester (red). Null: no number from IS, or an
   * optional group with no minimum.
   */
  tone: 'met' | 'ok' | 'short' | 'later' | 'urgent' | null;
  /** 1, 2… when more than one whole-plan group is listed ("· skupina 1"); else null. */
  wholeOrdinal: number | null;
  /** A subject the student is enrolled in now that will fill it ("nic nepřidávej"). */
  coveredByCurrent: string | null;
  /** Compulsory: what IS has not yet put in the arch (only while IS says one is missing). */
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

function toneOf(n: Omit<GroupNeed, 'tone' | 'wholeOrdinal'>): GroupNeed['tone'] {
  if (!n.known) return null;
  if (n.missing === 0) return n.picked === 0 ? 'met' : 'ok';
  if (!n.group.wholePlan) return 'short';
  return n.dueNow ? 'urgent' : 'later';
}

export function computeNeeds(
  plan: PlanGroups,
  arch: ArchRow[],
  picks: RegSubject[],
  studyPlan: StudyPlan | null
): GroupNeed[] {
  const archCodes = new Set(arch.map((r) => r.code));
  const pickCodes = new Set(picks.map((p) => p.code).filter((c) => !archCodes.has(c)));
  const last = lastSemester(studyPlan);
  const isGroups = isGroupsFor(plan.groups, studyPlan, plan.semester);
  const wholeCount = plan.groups.filter((g) => g.wholePlan && !isPlaceholderGroup(g)).length;
  let wholeSeen = 0;
  return plan.groups
    .map((group, index) => ({ group, index }))
    .filter(({ group }) => !isPlaceholderGroup(group))
    .map(({ group, index }) => {
      const isGroup = isGroups.get(index);
      const is = isGroup ? isMissingOf(isGroup.statusDescription) : null;
      const credits = is?.unit ? is.unit === 'credits' : group.minCredits !== undefined;
      // Every subject of the group, as both pages list it; IS counted the passed ones.
      const own: Pick<SubjectStatus, 'code' | 'name' | 'credits' | 'isFulfilled' | 'isEnrolled'>[] =
        [
          ...(isGroup?.subjects ?? []),
          ...group.subjects
            .filter((s) => !isGroup?.subjects.some((x) => x.code === s.code))
            .map((s) => ({ ...s, isFulfilled: false, isEnrolled: false })),
        ];
      const open = own.filter((s) => !s.isFulfilled);
      const inArch = amount(
        credits,
        open.filter((s) => archCodes.has(s.code))
      );
      const picked = amount(
        credits,
        open.filter((s) => pickCodes.has(s.code))
      );
      const current = open.filter(
        (s) => s.isEnrolled && !archCodes.has(s.code) && !pickCodes.has(s.code)
      );
      const known = is !== null;
      const gap = known ? Math.max(0, is.missing - inArch - picked) : 0;
      const min = known ? (group.minCount ?? group.minCredits ?? null) : null;
      // Done as IS sees it: the minimum less IS's own "chybí", plus the arch.
      const done =
        min === null ? inArch : Math.min(min, Math.max(0, min - (is?.missing ?? 0)) + inArch);
      const need = {
        group,
        index,
        unit: !known ? null : group.kind === 'required' ? null : credits ? 'credits' : 'subjects',
        min,
        have: done + picked,
        done,
        picked,
        missing: gap,
        known,
        dueNow: !group.wholePlan || (last !== null && plan.semester === last),
        // Only when what the student takes now fills the whole gap.
        coveredByCurrent:
          gap > 0 && amount(credits, current) >= gap ? current.map((s) => s.name).join(', ') : null,
        compulsoryMissing:
          group.kind === 'required' && gap > 0
            ? group.subjects.filter((s) => !archCodes.has(s.code) && !pickCodes.has(s.code))
            : [],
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
