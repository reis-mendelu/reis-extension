import type { PlanGroups, RegSubject, RegistrationPage } from '../../api/registration/types';

/**
 * The student's own faculty, in the catalogue's abbreviation (PEF, ZF): where
 * IS's compulsory subjects come from, else the plan's first subject. Null
 * before either has been read.
 */
export function homeFaculty(r: {
  page: RegistrationPage | null;
  plan: PlanGroups | null;
}): string | null {
  const required = r.page?.arch?.find((a) => a.required)?.faculty;
  return required ?? r.plan?.groups[0]?.subjects[0]?.faculty ?? null;
}

/**
 * Search hits with the student's own faculty first and the rest in IS's order.
 * Nothing is dropped: CSA's sports and other faculties' subjects stay listed.
 */
export function ownFacultyFirst(results: RegSubject[], home: string | null): RegSubject[] {
  if (!home) return results;
  return [
    ...results.filter((s) => s.faculty === home),
    ...results.filter((s) => s.faculty !== home),
  ];
}
