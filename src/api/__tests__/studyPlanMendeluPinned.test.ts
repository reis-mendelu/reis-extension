import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseStudyPlanDOM } from '../studyPlan';

/**
 * MENDELU's study plan, byte for byte. VŠE's InSIS gained "other options" per
 * group (the `predmety_vse` catalogue rows its studied-only view hides); MENDELU
 * prints only `predmety_vse` rows and they ARE its plan, so nothing about its
 * parse may move. Each hash is of `JSON.stringify(parseStudyPlanDOM(...))`,
 * taken on the parser before VŠE's options existed (2026-12-01).
 *
 * A failing hash means MENDELU's output changed: compare the parse against the
 * previous commit, never just update the hash. (There is no ČZU study-plan
 * fixture in the repo; ČZU has no `zobraz_vse_` toggle either, so it takes
 * MENDELU's path.)
 *
 * The four two-plans hashes moved once, on purpose (2026-12-02): EBC-AOS, the
 * NESPLNĚNO row, is no longer read as fulfilled. Setting its `isFulfilled` back
 * to true reproduces the 2026-12-01 hashes exactly; nothing else changed.
 */
const read = (name: string) =>
  readFileSync(resolve(process.cwd(), `src/api/__tests__/fixtures/${name}`), 'utf8');
const parse = (name: string, lang: 'cz' | 'en') =>
  parseStudyPlanDOM(new DOMParser().parseFromString(read(name), 'text/html'), lang);
const sha = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);

const PINNED = [
  ['study-plan-by-periods.two-plans.cz.html', 'cz', 'cba11483b29c3749'],
  ['study-plan-by-periods.two-plans.en.html', 'en', '5abdbae7a5dd41f1'],
  ['study-plan-by-plans.two-plans.cz.html', 'cz', 'bb2ea99784a7b825'],
  ['study-plan-by-plans.two-plans.en.html', 'en', '594620482e93228c'],
  ['study-plan-by-plans.three-plans.cz.html', 'cz', '16fe90fbe980971f'],
  ['study-plan-zameranis.cz.html', 'cz', '8c4660b3b0d903f4'],
  ['study-plan-zameranis.en.html', 'en', '303737d170835d16'],
] as const;

describe('MENDELU study plan parse is pinned', () => {
  for (const [name, lang, hash] of PINNED) {
    it(`${name}: same output as before VŠE's options`, () => {
      const plan = parse(name, lang);
      expect(sha(plan)).toBe(hash);
      const groups = plan.blocks.flatMap((b) => b.groups);
      expect(groups.filter((g) => 'options' in g)).toEqual([]);
    });
  }
});
