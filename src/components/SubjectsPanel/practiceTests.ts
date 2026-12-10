import type { CvicnyTest } from '@/api/cvicneTests';
import { currentSchool, schoolOrigin } from '@/utils/school';

/**
 * A subject's practice tests that IS lists as open (`Vstup` reachable), in IS's
 * order. Shared by the extension's záznamník line and the phone's subject
 * sheet, so both trees show the same tests for the same subject.
 */
export function accessiblePracticeTests(
  all: readonly CvicnyTest[] | null | undefined,
  subjectId: string | undefined
): CvicnyTest[] {
  // MENDELU only (schoolProfiles: practiceTests): another school's e-osnovy are unseen.
  if (!subjectId || !all || !currentSchool.has('practiceTests')) return [];
  return all.filter((t) => t.courseId === subjectId && t.status === 'accessible');
}

/** IS's list of every e-osnova: the same elis page the sync reads (api/cvicneTests.ts). */
export function practiceTestsListUrl(studium: string, lang: 'cz' | 'en'): string {
  return `${schoolOrigin()}/auth/elis/student/seznam_osnov.pl?studium=${studium};lang=${lang}`;
}
