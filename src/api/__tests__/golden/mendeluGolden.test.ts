import { readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { goldenJson, settle } from '@/test/golden/goldenJson';

vi.mock('@/api/client', async (importOriginal) => {
  const { goldenResponse } = await import('./goldenFetch');
  return {
    ...(await importOriginal<typeof import('@/api/client')>()),
    fetchWithAuth: vi.fn(async (url: string) => goldenResponse(url)),
  };
});
vi.mock('@/utils/reportError', () => ({ logError: vi.fn() }));

import { API_CASES } from './apiCases';
import { OTHER_CASES } from './otherCases';
import { read, readFixtures } from './goldenCase';

/**
 * MENDELU's golden output (spec 2026-12-01 §3, PR plan item 1).
 *
 * Every IS parser, over every real IS Mendelu page the repo holds as a fixture
 * (old and new IS design, cz and en), compared with the JSON committed under
 * `__golden__/`. reIS is going to every UIS school, and each school's parser
 * fix must leave MENDELU's ~1,950 students reading exactly what they read today.
 *
 * A diff here means a parser change altered what a MENDELU student sees. The
 * fix is in the parser, not in the snapshot. Re-recording (`vitest -u`) is
 * right only when the change to MENDELU is the point of the PR, and the PR has
 * to say so: a school PR that touches `__golden__/` is the thing to reject.
 */
const CASES = [...API_CASES, ...OTHER_CASES];

/** Fixture files that are NOT IS Mendelu pages, each with the reason. */
const NOT_MENDELU_IS: Record<string, string> = {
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
};

/** Every file under a `fixtures/` directory in src/. */
function fixtureFiles(dir = resolve(process.cwd(), 'src'), inFixtures = false): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory())
      return name === 'node_modules' ? [] : fixtureFiles(path, inFixtures || name === 'fixtures');
    return inFixtures ? [relative(process.cwd(), path)] : [];
  });
}

describe('MENDELU golden parser output', () => {
  // Parsers that stamp "now" (lastFetched) or read the clock get one fixed moment.
  beforeAll(() => vi.useFakeTimers({ now: new Date('2026-11-07T11:00:00Z'), toFake: ['Date'] }));
  afterAll(() => vi.useRealTimers());

  it('has one snapshot name per case', () => {
    const names = CASES.map((c) => c.name);
    expect(names.length).toBe(new Set(names).size);
  });

  for (const c of CASES) {
    it(c.name, async () => {
      const out = await settle(() => c.run(read));
      await expect(goldenJson(out)).toMatchFileSnapshot(`./__golden__/${c.name}.json`);
    });
  }

  it('covers every IS Mendelu fixture in src/ (runs last)', () => {
    const files = fixtureFiles();
    const left = files.filter((f) => !readFixtures.has(f) && !(f in NOT_MENDELU_IS));
    expect(left, 'add a case to apiCases.ts/otherCases.ts, or a reason to NOT_MENDELU_IS').toEqual(
      []
    );
    const gone = Object.keys(NOT_MENDELU_IS).filter((f) => !files.includes(f));
    expect(gone, 'remove deleted files from NOT_MENDELU_IS').toEqual([]);
  });
});
