import { describe, it, expect, vi, beforeEach } from 'vitest';
import { preparePage } from '../preparePage';
import { gunzipText } from '../gzip';

const { fetchWithAuth } = vi.hoisted(() => ({ fetchWithAuth: vi.fn() }));
vi.mock('../../client', async (orig) => ({
  ...(await orig<typeof import('../../client')>()),
  fetchWithAuth,
}));
vi.mock('../../user', () => ({ getUserId: async () => '654321' }));
const PARAMS = {
  studium: '123456',
  obdobi: '987',
  fullName: 'Jana Testovací',
  studentId: '654321',
  username: 'xtestova',
  email: 'xtestova@mendelu.cz',
};
const params = vi.hoisted(() => ({ current: null as Record<string, string> | null }));
vi.mock('../../../utils/userParams', () => ({
  getUserParams: async () => params.current,
}));

const html = (body: string) => new Response(`<html><head></head><body>${body}</body></html>`);

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

describe('preparePage', () => {
  beforeEach(() => {
    fetchWithAuth.mockReset();
    params.current = { ...PARAMS };
  });

  it('refuses without a name or a number to clean with, asking IS nothing', async () => {
    params.current = { ...PARAMS, fullName: '' };
    expect(await preparePage('exams')).toEqual({ ok: false, reason: 'noIdentity' });
    params.current = { ...PARAMS, studentId: ' ' };
    expect(await preparePage('exams')).toEqual({ ok: false, reason: 'noIdentity' });
    expect(fetchWithAuth).not.toHaveBeenCalled();
  });

  it("fetches the screen's IS page again, cleans it and gzips exactly what it shows", async () => {
    fetchWithAuth.mockResolvedValue(html('<p>Jana Testovací (654321)</p>'));
    const r = await preparePage('exams');
    expect(fetchWithAuth.mock.calls[0]![0]).toContain(
      '/auth/student/terminy_seznam.pl?studium=123456'
    );
    if (!r.ok) throw new Error(r.reason);
    expect(r.prepared.html).not.toMatch(/Testovací|654321/);
    expect(r.prepared.removed).toMatchObject({ name: true, studentId: true });
    expect(await gunzipText(b64ToBytes(r.prepared.gzipBase64))).toBe(r.prepared.html);
  });

  it('posts the timetable form as HTML, not the JSON the sync reads', async () => {
    fetchWithAuth.mockResolvedValue(html('<table></table>'));
    await preparePage('schedule');
    const [url, init] = fetchWithAuth.mock.calls[0]!;
    expect(url).toContain('/auth/katalog/rozvrhy_view.pl');
    expect(init.method).toBe('POST');
    // A plain string: it crosses postMessage to the content script in the
    // extension, and URLSearchParams cannot be structured-cloned.
    expect(typeof init.body).toBe('string');
    expect(() => structuredClone(init)).not.toThrow();
    expect(init.body).toContain('format=html');
    expect(init.headers).toEqual({ 'Content-Type': 'application/x-www-form-urlencoded' });
  });

  it("a subject's folder is sent only from this school's IS", async () => {
    fetchWithAuth.mockResolvedValue(html('<table></table>'));
    expect(await preparePage('files', 'https://evil.example/x')).toEqual({
      ok: false,
      reason: 'failed',
    });
    expect(fetchWithAuth).not.toHaveBeenCalled();
    const folder = 'https://is.mendelu.cz/auth/dok_server/slozka.pl?id=1;lang=cz';
    expect((await preparePage('files', folder)).ok).toBe(true);
    expect(fetchWithAuth.mock.calls[0]![0]).toBe(folder);
  });

  it("IS's login form is a lapsed session, never a page to send", async () => {
    fetchWithAuth.mockResolvedValue(html('<input name="credential_1" type="password">'));
    expect(await preparePage('subjects')).toEqual({ ok: false, reason: 'signedOut' });
  });

  it('a failed fetch is a failure, not an empty page', async () => {
    fetchWithAuth.mockResolvedValue(new Response('', { status: 502 }));
    expect(await preparePage('studyPlan')).toEqual({ ok: false, reason: 'failed' });
  });
});
