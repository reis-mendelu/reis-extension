import { describe, expect, it } from 'vitest';
import { SCHOOL_PROFILES } from '../schoolProfiles';
import {
  OPTIONAL_SCHOOL_IDS,
  authMatches,
  grantedSchoolIds,
  originPattern,
  schoolIdForPageUrl,
} from '../schoolPermissions';

describe('school permissions', () => {
  it('every school but MENDELU is optional, so an update never disables reIS', () => {
    expect(OPTIONAL_SCHOOL_IDS).not.toContain('mendelu');
    expect(OPTIONAL_SCHOOL_IDS).toHaveLength(Object.keys(SCHOOL_PROFILES).length - 1);
  });

  it('asks for the whole host, which is what permissions.request must name exactly', () => {
    expect(originPattern('insis.vse.cz')).toBe('https://insis.vse.cz/*');
  });

  it('runs on the same /auth/ pages as the static content script', () => {
    expect(authMatches('is.czu.cz')).toEqual([
      'https://is.czu.cz/auth/',
      'https://is.czu.cz/auth/?*',
      'https://is.czu.cz/auth/index.pl*',
    ]);
  });

  it('reads granted schools from permissions.getAll() origins, MENDELU and other hosts aside', () => {
    expect(
      grantedSchoolIds([
        'https://is.mendelu.cz/*',
        'https://insis.vse.cz/*',
        'https://photon.komoot.io/*',
        'https://is.czu.cz/*',
      ])
    ).toEqual(['vse', 'czu']);
  });

  it('a host must match exactly, never by suffix', () => {
    expect(grantedSchoolIds(['https://evil.insis.vse.cz/*'])).toEqual([]);
    expect(schoolIdForPageUrl('https://insis.vse.cz.evil.com/auth/')).toBeNull();
  });

  it('names the school of a page URL, and nothing for any other page', () => {
    expect(schoolIdForPageUrl('https://insis.vse.cz/auth/student/')).toBe('vse');
    expect(schoolIdForPageUrl('https://is.mendelu.cz/auth/')).toBe('mendelu');
    expect(schoolIdForPageUrl('https://www.google.com/')).toBeNull();
    expect(schoolIdForPageUrl('chrome://newtab/')).toBeNull();
    expect(schoolIdForPageUrl(null)).toBeNull();
    expect(schoolIdForPageUrl('not a url')).toBeNull();
  });
});
