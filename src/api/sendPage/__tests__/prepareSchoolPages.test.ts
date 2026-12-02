import { describe, it, expect, vi, beforeEach } from 'vitest';
import { prepareSchoolPages, SCHOOL_PAGES } from '../prepareSchoolPages';

const preparePage = vi.fn();
vi.mock('../preparePage', () => ({
  preparePage: (p: unknown, f: unknown) => preparePage(p, f),
}));

const ok = (page: string) => ({
  ok: true,
  prepared: { page, html: '<p></p>', bytes: 7, removed: {}, gzipBase64: 'H4sI' },
});

describe('prepareSchoolPages', () => {
  beforeEach(() => preparePage.mockReset());

  it('prepares every page in turn, the folder only when there is one', async () => {
    preparePage.mockImplementation(async (p: string) => ok(p));
    const progress = vi.fn();
    const r = await prepareSchoolPages(undefined, progress);
    if (!r.ok) throw new Error(r.reason);
    expect(r.prepared.map((p) => p.page)).toEqual(SCHOOL_PAGES.filter((p) => p !== 'files'));
    expect(progress).toHaveBeenLastCalledWith(7, 7);

    const withFolder = await prepareSchoolPages('https://is.example/f', vi.fn());
    if (!withFolder.ok) throw new Error(withFolder.reason);
    expect(withFolder.prepared.map((p) => p.page)).toContain('files');
    expect(preparePage).toHaveBeenLastCalledWith('files', 'https://is.example/f');
  });

  it('skips a page that cannot be had and sends the rest', async () => {
    preparePage.mockImplementation(async (p: string) =>
      p === 'exams' ? { ok: false, reason: 'failed' } : ok(p)
    );
    const r = await prepareSchoolPages(undefined, vi.fn());
    if (!r.ok) throw new Error(r.reason);
    expect(r.prepared.map((p) => p.page)).not.toContain('exams');
  });

  it.each(['signedOut', 'noIdentity'])('stops at the first %s', async (reason) => {
    preparePage.mockResolvedValue({ ok: false, reason });
    expect(await prepareSchoolPages(undefined, vi.fn())).toEqual({ ok: false, reason });
    expect(preparePage).toHaveBeenCalledTimes(1);
  });

  it('asks IS for one page at a time', async () => {
    let inFlight = 0;
    let most = 0;
    preparePage.mockImplementation(async (p: string) => {
      most = Math.max(most, ++inFlight);
      await new Promise((r) => setTimeout(r, 1));
      inFlight--;
      return ok(p);
    });
    await prepareSchoolPages(undefined, vi.fn());
    expect(most).toBe(1);
  });

  it('makes no further request once the sheet is closed', async () => {
    let open = true;
    preparePage.mockImplementation(async (p: string) => {
      open = false;
      return ok(p);
    });
    await prepareSchoolPages(undefined, vi.fn(), () => open);
    expect(preparePage).toHaveBeenCalledTimes(1);
  });

  it('nothing at all is "none"', async () => {
    preparePage.mockResolvedValue({ ok: false, reason: 'failed' });
    expect(await prepareSchoolPages(undefined, vi.fn())).toEqual({ ok: false, reason: 'none' });
  });
});
