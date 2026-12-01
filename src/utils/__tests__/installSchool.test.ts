import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Every case loads a fresh module graph: the installed school is module state,
// and the constants built from it (BASE_URL, the schedule URL) freeze when
// their module is first evaluated. That freeze is what these tests pin.
type SchoolModule = typeof import('../school');
let school: SchoolModule;

beforeEach(async () => {
  vi.resetModules();
  school = await import('../school');
});

afterEach(() => {
  vi.doUnmock('../../api/client');
  vi.doUnmock('../../api/user');
  vi.doUnmock('../userParams');
});

describe('which school a page or frame is', () => {
  it('reads the school from the IS host, exactly', () => {
    expect(school.schoolIdForHost('is.mendelu.cz')).toBe('mendelu');
    expect(school.schoolIdForHost('insis.vse.cz')).toBe('vse');
    expect(school.schoolIdForHost('is.czu.cz')).toBe('czu');
    expect(school.schoolIdForHost('uis.vssvalzbety.sk')).toBe('vssvalzbety');
    expect(school.schoolIdForHost('IS.CZU.CZ')).toBe('czu');
  });

  it('is MENDELU for any host it does not know', () => {
    expect(school.schoolIdForHost('is.czu.cz.evil.example')).toBe('mendelu');
    expect(school.schoolIdForHost('evil.example')).toBe('mendelu');
    expect(school.schoolIdForHost('')).toBe('mendelu');
    expect(school.schoolIdForHost(undefined)).toBe('mendelu');
  });

  it('reads the iframe parameter as a school id, and nothing else', () => {
    expect(school.schoolIdFromParam('czu')).toBe('czu');
    expect(school.schoolIdFromParam(null)).toBe('mendelu');
    expect(school.schoolIdFromParam('muni')).toBe('mendelu');
    expect(school.schoolIdFromParam('__proto__')).toBe('mendelu');
    expect(school.schoolIdFromParam('toString')).toBe('mendelu');
  });
});

describe('installSchool', () => {
  it('is MENDELU until something else is installed', () => {
    expect(school.currentSchool.id).toBe('mendelu');
    expect(school.schoolOrigin()).toBe('https://is.mendelu.cz');
  });

  it('makes currentSchool the installed school', () => {
    school.installSchool('czu');
    expect(school.currentSchool.id).toBe('czu');
    expect(school.currentSchool.host).toBe('is.czu.cz');
    expect(school.currentSchool.has('campusMap')).toBe(false);
    expect(school.currentSchool.emailFor('xnovak')).toBe('');
    expect(school.schoolOrigin()).toBe('https://is.czu.cz');
  });

  it('refuses another school once the first has been read', () => {
    expect(school.currentSchool.id).toBe('mendelu');
    // Constants built from the first school are frozen by now; a late install
    // would leave half the app on each school.
    expect(() => school.installSchool('czu')).toThrow(/before/);
    // The same school again is harmless (an entry that installs it twice).
    expect(() => school.installSchool('mendelu')).not.toThrow();
  });

  it("builds the IS URLs from the installed school's host (module evaluation order)", async () => {
    school.installSchool('czu');
    const fetchWithAuth = vi.fn(async () => new Response('<html></html>'));
    vi.doMock('../../api/client', async (importOriginal) => ({
      ...(await importOriginal<typeof import('../../api/client')>()),
      fetchWithAuth,
    }));
    vi.doMock('../../api/user', () => ({ getUserId: async () => '1' }));
    vi.doMock('../userParams', () => ({
      getUserParams: async () => ({ studium: '2', obdobi: '3' }),
    }));
    const { BASE_URL } = await import('../../api/client');
    const { fetchWeekSchedule } = await import('../../api/schedule');

    expect(BASE_URL).toBe('https://is.czu.cz');
    await fetchWeekSchedule().catch(() => undefined);
    const url = String((fetchWithAuth.mock.calls[0] as unknown[] | undefined)?.[0]);
    expect(url).toBe('https://is.czu.cz/auth/katalog/rozvrhy_view.pl?lang=cz');
  });

  it('keeps MENDELU on is.mendelu.cz', async () => {
    school.installSchool('mendelu');
    const { BASE_URL } = await import('../../api/client');
    expect(BASE_URL).toBe('https://is.mendelu.cz');
  });
});

// scripts/isHostSwap.ts defines VITE_REIS_SCHOOL in every build: 'mendelu' in
// the normal one, the school in a per-school build (REIS_SCHOOL=vse).
describe('the build-time school', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("does not pin a normal build ('mendelu'): the runtime school wins", async () => {
    vi.stubEnv('VITE_REIS_SCHOOL', 'mendelu');
    vi.resetModules();
    const fresh = await import('../school');
    fresh.installSchool('czu');
    expect(fresh.currentSchool.id).toBe('czu');
  });

  it('pins a per-school build, whatever the page says', async () => {
    vi.stubEnv('VITE_REIS_SCHOOL', 'vse');
    vi.resetModules();
    const fresh = await import('../school');
    fresh.installSchool('czu');
    expect(fresh.currentSchool.id).toBe('vse');
    // Written as MENDELU's host: the build's text swap makes it insis.vse.cz,
    // or leaves it for a REIS_PROTOTYPE=1 build that runs against MENDELU.
    expect(fresh.currentSchool.host).toBe('is.mendelu.cz');
    expect(fresh.currentSchool.has('campusMap')).toBe(false);
  });
});
