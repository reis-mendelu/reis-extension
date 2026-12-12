import { readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const FIXTURE_DIRS = ['fixtures', '__fixtures__', 'testdata'];

/** Fixture files that are NOT IS Mendelu pages, each with the reason. */
export const NOT_MENDELU_IS: Record<string, string> = {
  'src/api/__tests__/fixtures/odevzdavarny/vse.cz.html': 'VŠE (InSIS)',
  'src/api/__tests__/fixtures/odevzdavarny/vse.en.html': 'VŠE (InSIS)',
  'src/api/__tests__/fixtures/studijni-povinnosti.vse.cz.html': 'VŠE (InSIS)',
  'src/api/__tests__/fixtures/studijni-povinnosti.vse.en.html': 'VŠE (InSIS)',
  'src/api/__tests__/fixtures/syllabus.vse.cz.html': 'VŠE (InSIS)',
  'src/api/__tests__/fixtures/syllabus.vse.en.html': 'VŠE (InSIS)',
  'src/api/__tests__/fixtures/skm-pizzerie.cz.html': 'SKM canteen site, not IS',
  'src/api/__tests__/fixtures/skm-pizzerie.en.html': 'SKM canteen site, not IS',
  'src/api/__tests__/fixtures/sklub-pixie-page4.fragment.txt': 'S-klub website, not IS',
  'src/mobile/iskam/__tests__/fixtures/konta.html': 'WebISKAM (dorms), not IS',
  'src/mobile/iskam/__tests__/fixtures/pohledavky.html': 'WebISKAM (dorms), not IS',
  'src/mobile/iskam/__tests__/fixtures/pohledavky-empty.html': 'WebISKAM (dorms), not IS',
  'src/mobile/iskam/__tests__/fixtures/pohledavky-en.html': 'WebISKAM (dorms), not IS',
  'src/components/CampusMap/__tests__/fixtures/inBuildingFixtures.ts': 'map data, not a page',
  'src/components/CampusMap/__tests__/fixtures/mockMapEvents.ts': 'map events, not a page',
  'src/test/fixtures/lesson.ts': 'an app Lesson object, not a page',
  'src/test/fixtures/menuPage.ts': 'canteen menu objects, not a page',
  'src/test/fixtures/protected-aes256.pdf': 'a PDF, not a page',
  'src/test/fixtures/q39Plan.ts': 'map rooms, not a page',
  'src/test/fixtures/sklubVenueRow.ts': 'a Supabase venue row, not a page',
  'src/test/fixtures/designLabVenueRow.ts': 'a Supabase venue row, not a page',
};

/** A repo-relative path with `/` separators, whatever the OS (Windows' `relative` gives `\\`). */
export const toRepoPath = (p: string): string => p.replace(/\\/g, '/');

/** Every file under a fixture directory (`fixtures/`, `__fixtures__/`, `testdata/`) in src/. */
export function fixtureFiles(dir = resolve(process.cwd(), 'src'), inFixtures = false): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory())
      return name === 'node_modules'
        ? []
        : fixtureFiles(path, inFixtures || FIXTURE_DIRS.includes(name));
    // Forward slashes on every OS: the case table and NOT_MENDELU_IS are written that way.
    return inFixtures ? [toRepoPath(relative(process.cwd(), path))] : [];
  });
}

/**
 * IS parsers the golden does NOT cover, because the repo holds no whole
 * MENDELU page for them, only made-up fragments inside their unit tests. Those
 * tests still pin them, but a school PR touching one of these has no MENDELU
 * golden to pass. An anonymised MENDELU dump (`scrape:real --dump-html`) would
 * close this. Kept here so nobody assumes the net covers them.
 */
export const NO_MENDELU_PAGE = [
  'src/utils/parsers/syllabusParser.ts (and syllabus/*)',
  'src/utils/parsers/exams/* (one TS page only: examsSignupBlockedPage)',
  'src/api/subjects.ts (list.pl)',
  'src/api/schedule.ts (lessons beyond the timetable answers)',
  'src/api/studyStats.ts',
  'src/api/studyComparison.ts',
  'src/api/teachingWeek.ts',
  'src/api/eduroam.ts',
  'src/api/pastSubjects.ts',
  'src/api/search/peopleParserResults.ts, peopleParserGlobal.ts, subjectParser.ts',
  'src/utils/userParams/fetchers.ts (studium.pl identity, moje_studium.pl)',
];
