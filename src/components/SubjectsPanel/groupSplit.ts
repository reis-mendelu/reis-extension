import type { SubjectGroup, SubjectStatus } from '@/types/studyPlan';

/** IS's own word that the group is done: "SPLNĚNA" / "FULFILLED" ("NESPLNĚNA" is not). */
export const isGroupStatusFulfilled = (statusText: string): boolean =>
  /^SPLN[ĚE]N/i.test(statusText) || /^FULFILLED/i.test(statusText);

const untouched = (s: SubjectStatus) => !s.isFulfilled && !s.isEnrolled && s.enrollmentCount === 0;

/**
 * The subjects a group asks of the student, and the ones folded away as its
 * other options.
 *
 * VŠE's InSIS gives the options itself (`group.options`). ČZU prints a whole
 * catalogue inline instead (every language, 37-40 rows) under a group the
 * student fulfilled with one of them. Once IS says the group is fulfilled, the
 * rows nobody took (never enrolled, never attempted) are options, not work
 * left: they fold under "Další předměty skupiny" and leave the semester count.
 * A group not yet fulfilled keeps every row, since they are the choice still to make.
 * Display only: the parsed plan is not changed.
 */
export function splitGroup(group: SubjectGroup): {
  subjects: SubjectStatus[];
  options?: SubjectStatus[];
} {
  if (group.options) return { subjects: group.subjects, options: group.options };
  if (!isGroupStatusFulfilled((group.statusDescription || '').trim()))
    return { subjects: group.subjects };
  const options = group.subjects.filter(untouched);
  if (options.length === 0) return { subjects: group.subjects };
  return { subjects: group.subjects.filter((s) => !untouched(s)), options };
}
