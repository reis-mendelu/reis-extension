import { schoolOrigin } from '../utils/school';

/**
 * True only when `url` is an absolute https URL whose origin is exactly the
 * installed school's IS (https://is.mendelu.cz at MENDELU; utils/school.ts).
 * Used to gate credentialed (cookie-bearing) fetches in the content script.
 *
 * A substring/`startsWith` check is unsafe here: `startsWith('https://is.mendelu.cz')`
 * also matches `https://is.mendelu.cz.evil.com`, which would send the IS session
 * cookie to an attacker-controlled host. Comparing the parsed origin closes that gap.
 */
export function isIsMendeluUrl(url: string): boolean {
  try {
    return new URL(url).origin === schoolOrigin();
  } catch {
    return false;
  }
}
