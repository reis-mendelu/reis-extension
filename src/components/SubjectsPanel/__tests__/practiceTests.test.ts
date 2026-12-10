import { describe, expect, it } from 'vitest';
import { accessiblePracticeTests, practiceTestsListUrl } from '../practiceTests';
import type { CvicnyTest } from '@/api/cvicneTests';

const test = (over: Partial<CvicnyTest> = {}): CvicnyTest => ({
  courseId: '164062',
  courseNameCs: 'Odborná terminologie v AJ: IS/ICT',
  courseNameEn: 'English Terminology: IS/ICT',
  name: 'Cvičný test 1',
  url: 'https://is.mendelu.cz/auth/elis/student/seznam_osnov.pl?studium=1;obdobi=2;osnova=3;lang=cz',
  status: 'accessible',
  ...over,
});

/** One rule for both trees: which of IS's practice tests a subject shows. */
describe('accessiblePracticeTests', () => {
  it("keeps the subject's open tests and nothing else", () => {
    const all = [
      test({ name: 'a' }),
      test({ name: 'b', status: 'inaccessible' }),
      test({ name: 'c', courseId: '999999' }),
    ];
    expect(accessiblePracticeTests(all, '164062').map((t) => t.name)).toEqual(['a']);
  });
  it('is empty without a subject id or any tests', () => {
    expect(accessiblePracticeTests([test()], undefined)).toEqual([]);
    expect(accessiblePracticeTests(null, '164062')).toEqual([]);
  });
});

describe('practiceTestsListUrl', () => {
  // The list is IS's e-osnovy page under /auth/elis/, the page the sync reads
  // (api/cvicneTests.ts) and the page directory links. The extension linked
  // /auth/student/seznam_osnov.pl, a path neither of them uses.
  it("is the elis page the sync reads, in the student's language", () => {
    expect(practiceTestsListUrl('149707', 'en')).toBe(
      'https://is.mendelu.cz/auth/elis/student/seznam_osnov.pl?studium=149707;lang=en'
    );
  });
});
