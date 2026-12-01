import type { SchoolId } from '../utils/schoolProfiles';
import { grantedSchoolIds, schoolIdForPageUrl } from '../utils/schoolPermissions';

/** What the popup reads from the browser when it opens (popupBrowser.ts). */
export interface PopupFacts {
  /** The tab in front, readable through `activeTab`. Null for a page reIS may not see. */
  tabUrl: string | null;
  /** `permissions.getAll().origins`. */
  grantedOrigins: readonly string[];
  /** The school where the content script last ran (injector/rememberSchool.ts). */
  seenSchool: SchoolId | null;
}

export type PopupView =
  /** reIS knows the school and runs there: "Otevřít reIS v IS". */
  | { kind: 'open'; school: SchoolId }
  /** reIS does not know the school, or is not on at the school in front: the picker. */
  | { kind: 'pick'; preselected: SchoolId };

/** MENDELU is a required host; any other school runs only once its host is granted. */
export function isSchoolOn(id: SchoolId, grantedOrigins: readonly string[]): boolean {
  return id === 'mendelu' || grantedSchoolIds(grantedOrigins).includes(id);
}

/**
 * Which school the popup is about. The IS tab in front decides first; then
 * where reIS last ran; then a school granted but not visited yet. Otherwise
 * the picker: on the school reIS last ran at if its grant was since revoked,
 * else on MENDELU, where nearly every student is.
 */
export function popupView(facts: PopupFacts): PopupView {
  const on = (id: SchoolId) => isSchoolOn(id, facts.grantedOrigins);
  const tabSchool = schoolIdForPageUrl(facts.tabUrl);
  if (tabSchool) return on(tabSchool) ? { kind: 'open', school: tabSchool } : pick(tabSchool);
  if (facts.seenSchool && on(facts.seenSchool)) return { kind: 'open', school: facts.seenSchool };
  const granted = grantedSchoolIds(facts.grantedOrigins)[0];
  if (granted) return { kind: 'open', school: granted };
  return pick(facts.seenSchool ?? 'mendelu');
}

const pick = (preselected: SchoolId): PopupView => ({ kind: 'pick', preselected });
