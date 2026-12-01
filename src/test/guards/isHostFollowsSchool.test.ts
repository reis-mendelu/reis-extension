import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { countIsHostLiterals } from './isHostLiterals';

/**
 * reIS runs on every UIS school (docs/superpowers/specs/2026-12-01-reis-on-every-uis-school-design.md).
 * A URL built from a literal `is.mendelu.cz` still works at MENDELU, so CI,
 * which runs MENDELU only, never notices one: at VŠE or ČZU it quietly fetches
 * from, or links to, MENDELU's IS. Build IS URLs from the installed school
 * instead: `schoolOrigin()`, `currentSchool.host` (utils/school.ts) or
 * `BASE_URL` (api/client.ts).
 *
 * The literal may stay only on this list, each with its reason, and never
 * more often than counted here. Comments are not counted (isHostLiterals.ts).
 */
const ALLOWED: Record<string, { count: number; why: string }> = {
  'src/utils/schoolProfiles.ts': {
    count: 1,
    why: "MENDELU's profile row: the one place the host is defined.",
  },
  'src/utils/school.ts': {
    count: 1,
    why: "A per-school build's pinned host, which scripts/isHostSwap.ts rewrites in the bundle; leaves with that build (spec PR 8).",
  },
  'src/entrypoints/content.ts': {
    count: 3,
    why: "The static content-script matches, which become the manifest's. They stay exactly as they are; other schools are registered at runtime from optional hosts (spec PR 4).",
  },
  'src/entrypoints/background.ts': {
    count: 1,
    why: "The background poke's tab query. The background is MENDELU; covering every granted host is spec PR 4's.",
  },
  'src/utils/mock/data/supef.ts': {
    count: 1,
    why: 'Mock data for a MENDELU student, loaded only under VITE_USE_MOCK_DATA (demo mode reads a different entry); never fetched.',
  },
  'src/utils/mock/devSuggestions.ts': {
    count: 1,
    why: 'Dev-webapp mock report text quoting a MENDELU request; never fetched.',
  },
};

const ROOT = resolve(__dirname, '../../..');

describe('IS URLs follow the installed school', () => {
  const counts = countIsHostLiterals(ROOT);

  it('no file outside the list names is.mendelu.cz in code', () => {
    const outside = Object.fromEntries(Object.entries(counts).filter(([f]) => !(f in ALLOWED)));
    expect(outside).toEqual({});
  });

  it('a listed file names it no more often than counted', () => {
    const grown = Object.entries(ALLOWED)
      .filter(([f, { count }]) => (counts[f] ?? 0) > count)
      .map(([f, { count }]) => `${f}: ${counts[f]} > ${count}`);
    expect(grown).toEqual([]);
  });

  it('the list shrinks when a file stops naming it', () => {
    const lower = Object.entries(ALLOWED)
      .filter(([f, { count }]) => (counts[f] ?? 0) < count)
      .map(([f, { count }]) => `${f}: ${counts[f] ?? 0} < ${count}, lower the count`);
    expect(lower).toEqual([]);
  });

  it('every listed file says why', () => {
    for (const { why } of Object.values(ALLOWED)) expect(why.length).toBeGreaterThan(20);
  });
});
