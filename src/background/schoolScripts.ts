import { SCHOOL_PROFILES } from '../utils/schoolProfiles';
import type { SchoolId } from '../utils/schoolProfiles';
import { authMatches, grantedSchoolIds } from '../utils/schoolPermissions';

/**
 * Runs reIS at the other UIS schools whose host the student granted from the
 * popup (spec 2026-12-01, section 2). The manifest's content script names
 * MENDELU only, so for a granted school the background registers the same
 * script on the same `/auth/` pages.
 *
 * Re-checked from `permissions.getAll()` on every start, install, update and
 * permission change: Chrome clears persistent registrations on an update
 * (`UserScriptManager::OnExtensionWillBeInstalled`), and the student can
 * revoke a host from the browser's site-access menu at any time.
 */

/** The content script's built path (WXT: `content-scripts/<entry>.js`). */
export const CONTENT_SCRIPT_FILE = 'content-scripts/content.js';

const ID_PREFIX = 'reis-school-';

interface Registered {
  id: string;
}

/** The slice of `chrome` this file uses, so tests can hand in a fake. */
export interface SchoolScriptsApi {
  permissions: { getAll(): Promise<{ origins?: string[] }> };
  scripting: {
    getRegisteredContentScripts(): Promise<Registered[]>;
    registerContentScripts(
      scripts: { id: string; matches: string[]; js: string[]; runAt: 'document_start' }[]
    ): Promise<unknown>;
    unregisterContentScripts(filter: { ids: string[] }): Promise<unknown>;
    executeScript(injection: { target: { tabId: number }; files: string[] }): Promise<unknown>;
  };
  tabs: { query(query: { url: string[] }): Promise<{ id?: number }[]> };
}

let queue: Promise<void> = Promise.resolve();

/**
 * Makes the registered scripts match the granted schools. Runs one at a time:
 * the start, install and permission events can fire together, and registering
 * an id that already exists throws.
 */
export function syncSchoolScripts(api: SchoolScriptsApi): Promise<void> {
  const run = queue.then(() => sync(api));
  queue = run.catch(() => {});
  return run;
}

async function sync(api: SchoolScriptsApi): Promise<void> {
  const granted = grantedSchoolIds((await api.permissions.getAll()).origins ?? []);
  const wanted = new Set(granted.map((id) => ID_PREFIX + id));
  const ours = (await api.scripting.getRegisteredContentScripts())
    .map((s) => s.id)
    .filter((id) => id.startsWith(ID_PREFIX));

  const stale = ours.filter((id) => !wanted.has(id));
  if (stale.length > 0) await api.scripting.unregisterContentScripts({ ids: stale });

  const missing = granted.filter((id) => !ours.includes(ID_PREFIX + id));
  if (missing.length === 0) return;
  await api.scripting.registerContentScripts(
    missing.map((id) => ({
      id: ID_PREFIX + id,
      matches: authMatches(SCHOOL_PROFILES[id].host),
      js: [CONTENT_SCRIPT_FILE],
      runAt: 'document_start' as const,
    }))
  );
}

/**
 * A registered script runs on pages loaded after it, so the IS tabs the
 * student already had open get it injected once, right after the grant.
 */
export async function injectIntoOpenTabs(api: SchoolScriptsApi, id: SchoolId): Promise<void> {
  const tabs = await api.tabs.query({ url: authMatches(SCHOOL_PROFILES[id].host) });
  await Promise.all(
    tabs.map((tab) =>
      tab.id === undefined
        ? undefined
        : api.scripting
            .executeScript({ target: { tabId: tab.id }, files: [CONTENT_SCRIPT_FILE] })
            .catch(() => {})
    )
  );
}
