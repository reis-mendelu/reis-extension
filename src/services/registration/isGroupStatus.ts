import type { PlanGroup } from '../../api/registration/types';
import type { StudyPlan, SubjectGroup } from '../../types/studyPlan';

/**
 * What IS itself says a group still lacks, read from the Studijní plán's
 * group line (studijni_povinnosti.pl, synced as `statusDescription`):
 * "SPLNĚNA", "NESPLNĚNA chybí 2 předměty", "NOT ACCOMPLISHED missing 1 course".
 * IS counts passed subjects only: one enrolled or registered does not lower it.
 * Anything else is null, and reIS then says nothing about the group.
 */
export interface IsMissing {
  missing: number;
  /** Null for SPLNĚNA, which names no unit. */
  unit: 'subjects' | 'credits' | null;
}

export function isMissingOf(status: string): IsMissing | null {
  const s = status.replace(/\s+/g, ' ').trim();
  if (/^(SPLN[ĚE]NA|FULFILLED)$/i.test(s)) return { missing: 0, unit: null };
  const m = /(?:chybí|missing)\s+(\d+)\s+(\p{L}+)/iu.exec(s);
  if (!m) return null;
  const word = m[2]!.toLowerCase();
  const unit = /^(př|course|subject)/.test(word)
    ? 'subjects'
    : /^(kr|cr)/.test(word)
      ? 'credits'
      : null;
  return unit ? { missing: Number(m[1]), unit } : null;
}

/** "4. semestr LS 2026/2027 - PEF" → 4. */
const semesterOf = (title: string) => {
  const n = Number.parseInt(title, 10);
  return Number.isFinite(n) ? n : null;
};

/**
 * Each registrace.pl group matched to its group in the Studijní plán, by the
 * subjects they share: within the semester being registered, or within the
 * whole-plan blocks for a whole-plan group, so a subject offered in two
 * semesters never joins the wrong one. A Studijní plán group is claimed once.
 * The Studijní plán group lists every subject, also the ones registrace.pl
 * leaves out (passed ones, EXA-UP placeholders), so it is what IS counted.
 */
export function isGroupsFor(
  groups: PlanGroup[],
  plan: StudyPlan | null,
  semester: number | null
): Map<number, SubjectGroup> {
  const out = new Map<number, SubjectGroup>();
  if (!plan) return out;
  const claimed = new Set<SubjectGroup>();
  groups.forEach((group, index) => {
    const codes = new Set(group.subjects.map((s) => s.code));
    if (codes.size === 0) return;
    const pool = plan.blocks
      .filter((b) =>
        group.wholePlan
          ? b.isWholePlanPool
          : !b.isWholePlanPool && (semester === null || semesterOf(b.title) === semester)
      )
      .flatMap((b) => b.groups)
      .filter((g) => !claimed.has(g));
    let best: SubjectGroup | null = null;
    let bestShared = 0;
    for (const g of pool) {
      const shared = g.subjects.filter((s) => codes.has(s.code)).length;
      if (shared > bestShared) [best, bestShared] = [g, shared];
    }
    if (best) {
      claimed.add(best);
      out.set(index, best);
    }
  });
  return out;
}
