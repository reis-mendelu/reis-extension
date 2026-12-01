import { resolve } from 'node:path';
import { describe, it, expect, vi, afterAll, beforeAll } from 'vitest';
import { goldenJson } from '../../../src/test/golden/goldenJson';
import { installNodeRuntime } from '../nodeRuntime';
import { createReplayFetch, readDumpIndex } from '../replayFetch';

/**
 * ČZU replay (spec 2026-12-01 §3, PR plan item 1): the whole sync,
 * `collectRealData()`, run offline over one ČZU student's anonymised IS pages
 * (scripts/replay-dumps/czu, see its ANONYMISATION.md), compared with a
 * committed snapshot.
 *
 * It records what reIS reads at ČZU today, gaps included: the snapshot's
 * `misses` lists every request the dump has no page for (exams terms, the
 * pages ČZU's October dump lacks), so a fetcher that starts asking for a new
 * page shows up as a diff, and a parser fix for ČZU shows up as data appearing.
 * A diff is expected in a ČZU parser PR, and must be explained in it.
 */
const DUMP = resolve(__dirname, '../../replay-dumps/czu');

describe('ČZU replay', () => {
  // `lastSync` and the exam/term enrichment read the clock.
  beforeAll(() => vi.useFakeTimers({ now: new Date('2026-10-26T19:08:50Z'), toFake: ['Date'] }));
  afterAll(() => vi.useRealTimers());

  it('replays the dump to the committed snapshot', async () => {
    // The app still builds IS URLs on BASE_URL (is.mendelu.cz) until the
    // runtime school lands, so those requests are answered from the dump too.
    const replay = createReplayFetch(DUMP, { alsoServe: ['is.mendelu.cz'] });
    await installNodeRuntime({ host: replay.host, fetch: replay.fetch });
    expect(window.location.host).toBe('is.czu.cz');

    // After the runtime: @/api modules need its DOM and fetch at import time.
    const { collectRealData } = await import('../collectRealData');
    // What went wrong on the way is part of the snapshot: a section that fails
    // into its fallback would otherwise pass unnoticed. First line only, sorted:
    // stacks and timing are not.
    const diagnostics = new Set<string>();
    const note = (x: unknown) => diagnostics.add(String(x).split('\n')[0]!.trim());
    const quiet = vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
      note(chunk);
      return true;
    });
    const errors = vi.spyOn(console, 'error').mockImplementation((first: unknown) => note(first));
    const warns = vi.spyOn(console, 'warn').mockImplementation((first: unknown) => note(first));
    let data;
    try {
      data = await collectRealData();
    } finally {
      quiet.mockRestore();
      errors.mockRestore();
      warns.mockRestore();
    }

    // The README's promise: the dump holds the pages the sync reads, and no others.
    expect(
      readDumpIndex(DUMP)
        .pages.map((p) => p.file)
        .sort()
    ).toEqual(replay.served());

    await expect(
      goldenJson({
        data,
        served: replay.served(),
        defaulted: replay.defaulted(),
        misses: replay.misses(),
        diagnostics: [...diagnostics].sort(),
      })
    ).toMatchFileSnapshot('./__golden__/replay.czu.json');
  }, 60_000);
});
