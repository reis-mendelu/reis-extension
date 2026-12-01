/**
 * Opening the real IS from reIS.
 *
 * In the extension the content script injects reIS on IS's home page
 * (`/auth/`, `/auth/index.pl`). A link to that page therefore reopens reIS: an
 * IS outage notice has no link of its own, so "Otevřít v IS" sent the student
 * straight back to the app they were trying to leave.
 *
 * A link that must show IS itself carries `#reis-off`. The content script
 * checks `isReisOff(location.hash)` first and then does nothing on that page
 * load. A URL fragment, not a query flag: it never reaches IS, so there is no
 * parameter for IS to reject, and it changes nothing on the phone, where no
 * content script runs.
 *
 * The content script loads this file, so it imports only `utils/school`, which
 * the content script has already loaded to install the school.
 */

import { currentSchool } from './school';

export const REIS_OFF_HASH = '#reis-off';

/** The pages the content script injects reIS on — and no other. */
export function isDashboardPath(pathname: string): boolean {
  return pathname === '/auth/' || pathname === '/auth/index.pl';
}

export function isReisOff(hash: string): boolean {
  return hash === REIS_OFF_HASH;
}

/**
 * `url`, made to open IS itself when it would otherwise reopen reIS. Any other
 * link, or one that already has a fragment, comes back unchanged.
 */
export function openInRealIs(url: string): string {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || u.hostname !== currentSchool.host) return url;
    if (!isDashboardPath(u.pathname) || u.hash) return url;
    u.hash = REIS_OFF_HASH;
    return u.href;
  } catch {
    return url;
  }
}
