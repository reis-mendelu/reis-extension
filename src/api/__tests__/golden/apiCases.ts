import { parseAttendance } from '@/api/attendance';
import { parseBulletinHtml } from '@/api/bulletin';
import { parseClassmatesPage } from '@/api/classmates';
import { fetchCvicneTests } from '@/api/cvicneTests';
import { parseServerFiles } from '@/api/documents/parser';
import { readTimetableAnswer } from '@/api/impersonation/timetableQuery';
import { parseIsNoticesHtml } from '@/api/isNotices';
import { parsePersonProfile } from '@/api/personProfile';
import { parseMendeluProfileResult } from '@/api/search/peopleParserProfile';
import { parseStudyPlanDOM } from '@/api/studyPlan';
import { parsePlanComment } from '@/api/studyPlanComment';
import { parseTermDurationPage } from '@/api/termDuration';
import { isTermDetailPage, parseExamClassmatesPage, parseTermNotePage } from '@/api/terminyInfo';
import { parsePhPage, parseVtPage } from '@/api/zaznamnik';
import { parseOdevzdavarnyPage, parsePeriodIds } from '@/utils/parsers/odevzdavarnyParser';
import { API_FX, bothLangs, doc, type GoldenCase } from './goldenCase';
import { serveByLang } from './goldenFetch';

const each = <T>(items: T[], make: (item: T) => GoldenCase): GoldenCase[] => items.map(make);

/** Every MENDELU page under src/api/__tests__/fixtures, through the parser that reads it in the app. */
export const API_CASES: GoldenCase[] = [
  ...each(
    [
      ['clovek-private-email', 900349],
      ['clovek-no-private-email', 901037],
      ['clovek-redesigned.en', 900349],
    ] as const,
    ([stem, id]) => ({
      name: `personProfile.${stem}`,
      run: (read) => parsePersonProfile(read(`${API_FX}/${stem}.html`), id),
    })
  ),
  {
    name: 'peopleSearchProfile.clovek-redesigned.en',
    run: (read) =>
      parseMendeluProfileResult(
        doc(read(`${API_FX}/clovek-redesigned.en.html`)),
        'https://is.mendelu.cz/auth/lide/'
      ),
  },
  ...each(['is-rozvrh-no-results', 'is-rozvrh-no-results-en'], (stem) => ({
    name: `timetable.${stem}`,
    run: (read) => readTimetableAnswer(read(`${API_FX}/${stem}.html`)),
  })),
  ...each(['pef-komb-block', 'pef-prez-parity', 'pef-prez-recorded'], (stem) => ({
    name: `attendance.${stem}`,
    run: (read) => parseAttendance(read(`${API_FX}/list-zaznamniku/${stem}.cz.html`)),
  })),
  ...['801', '812', '829'].flatMap((obdobi) =>
    bothLangs(`${API_FX}/odevzdavarny`, `obdobi-${obdobi}`).map(([lang, path]): GoldenCase => ({
      name: `odevzdavarny.obdobi-${obdobi}.${lang}`,
      run: (read) => {
        const page = doc(read(path));
        return { rows: parseOdevzdavarnyPage(page, lang), periodIds: parsePeriodIds(page) };
      },
    }))
  ),
  {
    name: 'cvicneTests.seznam-osnov-single',
    run: async (read) => {
      serveByLang(
        read(`${API_FX}/seznam-osnov-single.cz.html`),
        read(`${API_FX}/seznam-osnov-single.en.html`)
      );
      return fetchCvicneTests('1');
    },
  },
  ...each(['slozka-11.on0', 'slozka-11.on1', 'slozka-96.on0'], (stem) => ({
    name: `documents.${stem}`,
    run: (read) => parseServerFiles(read(`${API_FX}/${stem}.cz.html`)),
  })),
  ...each(['on0', 'on8', 'on12'], (on) => ({
    name: `classmates.spoluzaci-predmet.${on}`,
    run: (read) => parseClassmatesPage(doc(read(`${API_FX}/spoluzaci-predmet.${on}.cz.html`))),
  })),
  ...each(
    [
      ['study-plan-by-periods.two-plans', ['cz', 'en']],
      ['study-plan-by-plans.three-plans', ['cz']],
      ['study-plan-by-plans.two-plans', ['cz', 'en']],
      ['study-plan-zameranis', ['cz', 'en']],
    ] as const,
    ([stem, langs]) => ({
      name: `studyPlan.${stem}`,
      run: (read) =>
        Object.fromEntries(
          langs.map((lang) => [
            lang,
            parseStudyPlanDOM(doc(read(`${API_FX}/${stem}.${lang}.html`)), lang),
          ])
        ),
    })
  ),
  ...each(['boi', 'ndesg'], (stem) => ({
    name: `studyPlanComment.${stem}`,
    run: (read) => parsePlanComment(doc(read(`${API_FX}/study-plan-comment.${stem}.cz.html`))),
  })),
  {
    name: 'termDetail.terminy-info-duration',
    run: (read) => {
      const page = doc(read(`${API_FX}/terminy-info-duration.html`));
      return {
        isTermDetailPage: isTermDetailPage(page),
        note: parseTermNotePage(page),
        durationMinutes: parseTermDurationPage(page),
        classmates: parseExamClassmatesPage(page),
      };
    },
  },
  ...each(['vyveska', 'vyveska-single.cz', 'vyveska-single.en'], (stem) => ({
    name: `bulletin.${stem}`,
    run: (read) => parseBulletinHtml(read(`${API_FX}/${stem}.html`)),
  })),
  ...each(
    [
      'zasadky-prod.cz',
      'zasadky-prod.en',
      'zasadky-prod-crit.cz',
      'zasadky-test.cz',
      'zasadky-test.en',
    ],
    (stem) => ({
      name: `isNotices.${stem}`,
      run: (read) => parseIsNoticesHtml(read(`${API_FX}/${stem}.html`)),
    })
  ),
  ...each(
    [
      'ph-empty',
      'ph-prior-semester',
      'ph-slucka-column',
      'ph-uict-all-arches-empty',
      'ph-with-data',
    ],
    (stem) => ({
      name: `zaznamnik.${stem}`,
      run: (read) => parsePhPage(read(`${API_FX}/zaznamnik/${stem}.html`)),
    })
  ),
  ...each(['vt-no-tests', 'vt-prior-semester', 'vt-with-por-column', 'vt-with-tests'], (stem) => ({
    name: `zaznamnik.${stem}`,
    run: (read) => parseVtPage(read(`${API_FX}/zaznamnik/${stem}.html`)),
  })),
];
