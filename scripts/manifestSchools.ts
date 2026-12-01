import { SCHOOL_PROFILES } from '../src/utils/schoolProfiles';
import { OPTIONAL_SCHOOL_IDS, originPattern } from '../src/utils/schoolPermissions';
import { IS_HOST } from './isHostSwap';

/**
 * The other UIS schools in reIS's manifest (spec 2026-12-01, Q12), read by
 * wxt.config.ts. Their IS hosts are OPTIONAL, granted from the toolbar popup:
 * a new REQUIRED host disables every existing Chrome install on update until
 * the student accepts (lab 2026-11-14); optional ones did not (lab 2026-12-01).
 * A per-school build's own host is required already (isHostSwap.ts), so it is
 * left out.
 */
export const OTHER_SCHOOL_ORIGINS: string[] = OPTIONAL_SCHOOL_IDS.map(
  (id) => SCHOOL_PROFILES[id].host
)
  .filter((host) => host !== IS_HOST)
  .map(originPattern);

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- WXT's manifest object, as its hook hands it over
type Manifest = Record<string, any>;

/**
 * A per-school build (until the spec's PR 8 removes it) is one school's
 * listing: it keeps the manifest it always had, without the other schools,
 * the permissions that switch them on, or the popup for it.
 */
export function withoutOtherSchools(manifest: Manifest): void {
  delete manifest.optional_host_permissions;
  manifest.permissions = manifest.permissions?.filter(
    (p: string) => p !== 'scripting' && p !== 'activeTab'
  );
  for (const war of manifest.web_accessible_resources ?? []) {
    if (typeof war === 'object') war.matches = ['https://is.mendelu.cz/*'];
  }
  const action = manifest.action ?? manifest.browser_action;
  if (action) action.default_popup = 'main.html';
}

/**
 * MV2 (Firefox) has no `optional_host_permissions` and WXT drops it, so the
 * other schools' hosts go where MV2 keeps optional hosts.
 */
export function otherSchoolsForMv2(manifest: Manifest, swapped: boolean): void {
  if (!swapped) {
    manifest.optional_permissions = [
      ...(manifest.optional_permissions ?? []),
      ...OTHER_SCHOOL_ORIGINS,
    ];
  }
  delete manifest.optional_host_permissions;
}
