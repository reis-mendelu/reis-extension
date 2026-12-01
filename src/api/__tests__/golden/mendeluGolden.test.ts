import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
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
import { NOT_MENDELU_IS, fixtureFiles, toRepoPath } from './goldenCoverage';

/**
 * MENDELU's golden output (spec 2026-12-01 §3, PR plan item 1).
 *
 * Every IS parser that has a real IS Mendelu page in the repo, over every such
 * page (old and new IS design, cz and en), compared with the JSON committed
 * under `__golden__/`. The parsers with no MENDELU page to run are listed in
 * goldenCoverage.ts (`NO_MENDELU_PAGE`): this net does not cover them. reIS is going to every UIS school, and each school's parser
 * fix must leave MENDELU's ~1,950 students reading exactly what they read today.
 *
 * A diff here means a parser change altered what a MENDELU student sees. The
 * fix is in the parser, not in the snapshot. Re-recording (`vitest -u`) is
 * right only when the change to MENDELU is the point of the PR, and the PR has
 * to say so: a school PR that touches `__golden__/` is the thing to reject.
 */
const CASES = [...API_CASES, ...OTHER_CASES];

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
      // Key order kept as the parser built it: for these synchronous parsers it
      // is deterministic, and it can decide what a screen lists first.
      await expect(goldenJson(out, { sortKeys: false })).toMatchFileSnapshot(
        `./__golden__/${c.name}.json`
      );
    });
  }

  it('covers every IS Mendelu fixture in src/', async () => {
    // Every case reads its pages again, so this holds under -t or on its own.
    for (const c of CASES) await settle(() => c.run(read));
    const files = fixtureFiles();
    const left = files.filter((f) => !readFixtures.has(f) && !(f in NOT_MENDELU_IS));
    expect(left, 'add a case to apiCases.ts/otherCases.ts, or a reason to NOT_MENDELU_IS').toEqual(
      []
    );
    const gone = Object.keys(NOT_MENDELU_IS).filter((f) => !files.includes(f));
    expect(gone, 'remove deleted files from NOT_MENDELU_IS').toEqual([]);
  });

  it('compares fixture paths with / on every OS', () => {
    expect(toRepoPath('src\\api\\__tests__\\fixtures\\a.cz.html')).toBe(
      'src/api/__tests__/fixtures/a.cz.html'
    );
    expect(fixtureFiles().every((f) => !f.includes('\\'))).toBe(true);
  });

  it('keeps no snapshot without a case', () => {
    const names = new Set(CASES.map((c) => `${c.name}.json`));
    const stale = readdirSync(resolve(__dirname, '__golden__')).filter((f) => !names.has(f));
    expect(stale, 'delete snapshots whose case is gone').toEqual([]);
  });
});
