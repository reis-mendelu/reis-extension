import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { SCHOOL_PROFILES } from '../../utils/schoolProfiles';

/**
 * The database knows the schools by a list in two kinds of places: the
 * `school` CHECK on each telemetry table, and the `p_school not in (...)` test
 * at the top of each writer. A school in `SCHOOL_PROFILES` that the database
 * does not know fails quietly: its daily count raises and is never retried
 * into a row, its feature counters raise, its reports come back 'rejected'.
 * Nobody sees an error; the school just reads zero in the admin card. This pins
 * every list, as the newest migration leaves it, to the profiles (the same
 * idea as featureSignalWhitelist.test.ts).
 */
const DIR = 'supabase/migrations';

const files = readdirSync(DIR)
  .filter((f) => f.endsWith('.sql'))
  .sort();

const ids = (list: string) => [...list.matchAll(/'([a-z]+)'/g)].map((m) => m[1]!).sort();

/** The list in the LAST match of `pattern` across the migrations, in order. */
function last(pattern: RegExp): string[] {
  let found: string[] | null = null;
  for (const f of files) {
    for (const m of readFileSync(join(DIR, f), 'utf8').matchAll(pattern)) found = ids(m[1]!);
  }
  if (!found) throw new Error(`no school list matching ${pattern} in ${DIR}`);
  return found;
}

/** The writer's own check, read from the newest body of `fn`. */
function writer(fn: string): string[] {
  let body: string | null = null;
  const start = new RegExp(`create or replace function public\\.${fn}\\(`, 'gi');
  for (const f of files) {
    const sql = readFileSync(join(DIR, f), 'utf8');
    for (const m of sql.matchAll(start)) {
      // Up to the end of its own body: the dollar tag it opens with ($$, $_$).
      const tag = sql.slice(m.index).match(/\bas\s+(\$[a-z_]*\$)/i)?.[1] ?? '$$';
      const open = sql.indexOf(tag, m.index) + tag.length;
      body = sql.slice(m.index, sql.indexOf(tag, open) + tag.length);
    }
  }
  const check = body?.match(/p_school not in \(([^)]*)\)/i);
  if (!check) throw new Error(`no school check in the newest ${fn}`);
  return ids(check[1]!);
}

describe('school id whitelist', () => {
  const schools = Object.keys(SCHOOL_PROFILES).sort();

  it.each(['daily_active_usage', 'feature_usage', 'suggestions'])(
    '%s: the column check accepts every school',
    (table) => {
      expect(
        last(new RegExp(`${table}_school_check check \\(school in \\(([^)]*)\\)\\)`, 'gi'))
      ).toEqual(schools);
    }
  );

  it.each([
    'track_daily_usage_v2',
    'track_feature_usage_v2',
    'submit_suggestion_v4',
    'submit_suggestion_v5',
    'submit_suggestion_v6',
  ])('%s accepts every school', (fn) => {
    expect(writer(fn)).toEqual(schools);
  });
});
