import { findLeafUrl, findPeriodPoc } from '@/api/impersonation/catalogNav';
import { parseCatalogPlan } from '@/api/impersonation/catalogPlan';
import { readTimetableAnswer } from '@/api/impersonation/timetableQuery';
import {
  parseCourses,
  parseCriteria,
  parseGroupNumbers,
  parseRanges,
  parseRozvrhRows,
} from '@/api/impersonation/timetableForm';
import { parsePersonProfile } from '@/api/personProfile';
import { parseRegistrationPage } from '@/api/registration/parsePage';
import { parsePlanGroups } from '@/api/registration/parsePlan';
import { parseSearchResults } from '@/api/registration/parseSearch';
import { parseExemptionForm } from '@/api/registration/exemption';
import { parseExamData } from '@/utils/parsers/exams';
import { SIGNUP_BLOCKED_PAGE } from '@/test/fixtures/examsSignupBlockedPage';
import { parseBlockReasonPage } from '@/utils/parsers/exams/blockReasonParser';
import * as REASON_PAGES from '@/test/fixtures/examBlockReasonPages';
import {
  STUDENT_PROFILE_HTML_EN,
  TEACHER_PROFILE_HTML_EN,
} from '@/test/fixtures/personProfileEnglish';
import { TEACHER_PROFILE_HTML } from '@/test/fixtures/personProfileTeacher';
import { IMP_FX, doc, read as recordRead, type GoldenCase } from './goldenCase';

const each = <T>(items: T[], make: (item: T) => GoldenCase): GoldenCase[] => items.map(make);
const YEARS = [1, 2, 3, 4, 5, 6];
const REG_FX = 'src/api/registration/__fixtures__';

/**
 * The persona (impersonation) pages under src/api/impersonation/__tests__/fixtures,
 * and the IS pages kept as TypeScript modules in src/test/fixtures.
 */
export const OTHER_CASES: GoldenCase[] = [
  {
    name: 'catalogNav.catalog-periods-pef',
    run: (read) => {
      const page = doc(read(`${IMP_FX}/catalog-periods-pef.html`));
      const labels = [
        'ZS 2026/2027',
        'LS 2025/2026',
        'ZS 2025/2026',
        'ZS 2012/2013',
        'ZS 1987/1988',
      ];
      return Object.fromEntries(labels.map((l) => [l, findPeriodPoc(page, l)]));
    },
  },
  ...each(
    ['catalog-programme-bf-801', 'catalog-programme-bf-801.auth', 'catalog-programme-no-forms'],
    (stem) => ({
      name: `catalogNav.${stem}`,
      run: (read) => findLeafUrl(doc(read(`${IMP_FX}/${stem}.html`))),
    })
  ),
  ...each(['catalog-plan-bf-801', 'catalog-plan-boi-redesigned'], (stem) => ({
    name: `catalogPlan.${stem}`,
    run: (read) => ({
      cz: parseCatalogPlan(doc(read(`${IMP_FX}/${stem}.cz.html`))),
      en: parseCatalogPlan(doc(read(`${IMP_FX}/${stem}.en.html`))),
    }),
  })),
  ...each(
    ['rozvrh-bf-y1-g2.cz', 'rozvrh-bf-y1-g2.en', 'rozvrh-predmet-ft.cz', 'rozvrh-predmet-ft.en'],
    (stem) => ({
      name: `timetable.${stem}`,
      run: (read) => readTimetableAnswer(read(`${IMP_FX}/${stem}.json`)),
    })
  ),
  {
    name: 'timetableForm.rozvrh-index',
    run: (read) => parseRanges(doc(read(`${IMP_FX}/rozvrh-index.html`))),
  },
  {
    name: 'timetableForm.rozvrh-range',
    run: (read) =>
      parseRozvrhRows(doc(read(`${IMP_FX}/rozvrh-range.html`)), { z: '20260921', k: '20261213' }),
  },
  {
    name: 'timetableForm.rozvrh-criteria',
    run: (read) => {
      const page = doc(read(`${IMP_FX}/rozvrh-criteria.html`));
      return { criteria: parseCriteria(page), courses: parseCourses(page) };
    },
  },
  ...each(['rozvrh-list-bf-y1', 'rozvrh-list-zf-chp-y1'], (stem) => ({
    name: `timetableForm.${stem}`,
    run: (read) => {
      const page = doc(read(`${IMP_FX}/${stem}.html`));
      return {
        courses: parseCourses(page),
        groupsByYear: Object.fromEntries(YEARS.map((y) => [y, parseGroupNumbers(page, y)])),
      };
    },
  })),
  {
    name: 'exams.examsSignupBlockedPage',
    run: () => {
      recordRead('src/test/fixtures/examsSignupBlockedPage.ts');
      return parseExamData(SIGNUP_BLOCKED_PAGE, 'cz');
    },
  },
  {
    name: 'blockReason.examBlockReasonPages',
    run: () => {
      recordRead('src/test/fixtures/examBlockReasonPages.ts');
      return Object.fromEntries(
        Object.entries(REASON_PAGES).map(([k, html]) => [k, parseBlockReasonPage(doc(html))])
      );
    },
  },
  {
    name: 'personProfile.personProfileTeacher',
    run: () => {
      recordRead('src/test/fixtures/personProfileTeacher.ts');
      return parsePersonProfile(TEACHER_PROFILE_HTML, 18583);
    },
  },
  {
    name: 'personProfile.personProfileEnglish',
    run: () => {
      recordRead('src/test/fixtures/personProfileEnglish.ts');
      return {
        teacher: parsePersonProfile(TEACHER_PROFILE_HTML_EN, 18583),
        student: parsePersonProfile(STUDENT_PROFILE_HTML_EN, 900349),
      };
    },
  },
  // Registrace předmětů (registrace.pl): the bare page, the add answers, the
  // plan and search POST answers, and the English page with no arch.
  ...each(['page', 'add-mixed', 'add-again', 'english-no-arch'], (stem) => ({
    name: `registration.${stem}`,
    run: (read) => parseRegistrationPage(read(`${REG_FX}/${stem}.html`)),
  })),
  { name: 'registration.plan', run: (read) => parsePlanGroups(read(`${REG_FX}/plan.html`)) },
  { name: 'registration.search', run: (read) => parseSearchResults(read(`${REG_FX}/search.html`)) },
  // The žádost o výjimku: a row over its limit, and the form of zadani_zadosti.pl.
  {
    name: 'registration.zadost-arch',
    run: (read) => parseRegistrationPage(read(`${REG_FX}/zadost/arch-over-limit.html`)),
  },
  {
    name: 'registration.zadost-form',
    run: (read) => parseExemptionForm(read(`${REG_FX}/zadost/form.html`)),
  },
];
