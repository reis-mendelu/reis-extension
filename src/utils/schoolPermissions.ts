import { SCHOOL_PROFILES } from './schoolProfiles';
import type { SchoolId } from './schoolProfiles';

/**
 * The browser permissions behind reIS at the other UIS schools (spec
 * 2026-12-01, Q12). MENDELU is the one REQUIRED host; every other school's IS
 * host is OPTIONAL and granted from the toolbar popup with one click. A new
 * required host disables every existing Chrome install on update until the
 * student accepts (lab 2026-11-14, `disable_reasons: [2]`); an optional one
 * does not.
 *
 * Imports only the profile table: wxt.config.ts (Node), the background and
 * the popup all read it.
 */

/** Every school whose host is an optional permission, in the profile table's order. */
export const OPTIONAL_SCHOOL_IDS: readonly SchoolId[] = (
  Object.keys(SCHOOL_PROFILES) as SchoolId[]
).filter((id) => id !== 'mendelu');

/** The pattern a host is declared and requested as. `permissions.request` must name it exactly. */
export const originPattern = (host: string): string => `https://${host}/*`;

/**
 * The pages the content script runs on: the same three `/auth/` patterns as the
 * static entry in entrypoints/content.ts, for another school's host.
 */
export const authMatches = (host: string): string[] => [
  `https://${host}/auth/`,
  `https://${host}/auth/?*`,
  `https://${host}/auth/index.pl*`,
];

/** The optional schools among `permissions.getAll().origins`, matched exactly. */
export function grantedSchoolIds(origins: readonly string[]): SchoolId[] {
  const granted = new Set(origins);
  return OPTIONAL_SCHOOL_IDS.filter((id) => granted.has(originPattern(SCHOOL_PROFILES[id].host)));
}

/** The school whose IS serves `url`, or null for any other page (unlike `schoolIdForHost`, no MENDELU default). */
export function schoolIdForPageUrl(url: string | null | undefined): SchoolId | null {
  if (!url) return null;
  let host: string;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
    host = parsed.hostname.toLowerCase();
  } catch {
    return null;
  }
  const found = Object.values(SCHOOL_PROFILES).find((p) => p.host === host);
  return found ? found.id : null;
}

/**
 * chrome.storage.local key: the school where the content script last ran
 * (injector/rememberSchool.ts). The popup reads it to know the school without
 * asking, which is how nearly every MENDELU student skips the picker.
 */
export const SEEN_SCHOOL_KEY = 'reis_school_seen';
