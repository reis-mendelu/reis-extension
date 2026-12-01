import { beforeEach, describe, expect, it, vi } from 'vitest';

// UIS PR 3 moved every IS URL onto the installed school. Several are module
// constants (the Starý IS page list, the exam and person-profile bases), which
// freeze when their module is first evaluated: these cases load a fresh graph
// with ČZU installed first, the way an entry point does, and check that what
// they build is ČZU's IS. MENDELU's own strings are pinned by the existing
// tests of each module, which run with the default school.
beforeEach(async () => {
  vi.resetModules();
  const { installSchool } = await import('../school');
  installSchool('czu');
});

const CZU = 'https://is.czu.cz';

describe('IS URLs at another school', () => {
  it('the Starý IS page list', async () => {
    const { pagesData } = await import('../../data/pages/index');
    const hrefs = pagesData.flatMap((c) => c.children.map((p) => p.href));
    expect(hrefs.length).toBeGreaterThan(50);
    expect(hrefs.filter((h) => !h.startsWith(`${CZU}/`))).toEqual([]);
  });

  it('module-constant bases', async () => {
    const { absoluteIsUrl } = await import('../parsers/exams/isUrl');
    const { isPersonProfileUrl } = await import('../isPersonProfileUrl');
    const { toDirectDownloadUrl } = await import('../../api/isDocumentUrl');
    expect(absoluteIsUrl('terminy_info.pl?termin=1')).toBe(
      `${CZU}/auth/student/terminy_info.pl?termin=1`
    );
    expect(isPersonProfileUrl(7, 'cz')).toBe(`${CZU}/auth/lide/clovek.pl?id=7;lang=cz`);
    expect(toDirectDownloadUrl(`${CZU}/auth/dok_server/dokumenty_cteni.pl?dok=12;id=34`)).toBe(
      `${CZU}/auth/dok_server/slozka.pl?download=12;id=34;z=1;lang=cz`
    );
  });

  it('call-time builders', async () => {
    const { syllabusUrl } = await import('../syllabusUrl');
    const { normalizeFileUrl } = await import('../fileUrl');
    const { openInRealIs } = await import('../reisOff');
    const { isLoginUrl, isCookieUrl } = await import('../../mobile/inAppLoginDeps');
    const { validateUrl } = await import('../validation/domainValidators');
    expect(syllabusUrl('123', 'cz')).toBe(`${CZU}/auth/katalog/syllabus.pl?predmet=123;lang=cz`);
    expect(normalizeFileUrl('/auth/dok_server/a.pl?x=1;y=2')).toBe(
      `${CZU}/auth/dok_server/a.pl?x=1&y=2`
    );
    expect(openInRealIs(`${CZU}/auth/`)).toBe(`${CZU}/auth/#reis-off`);
    expect(openInRealIs('https://is.mendelu.cz/auth/')).toBe('https://is.mendelu.cz/auth/');
    expect(isLoginUrl()).toBe(`${CZU}/system/login.pl?lang=cz`);
    expect(isCookieUrl()).toBe(`${CZU}/`);
    expect(validateUrl('/auth/x.pl')).toBe(`${CZU}/auth/x.pl`);
  });
});
