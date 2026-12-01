/**
 * Whether the content script has already started in this page. Kept on the
 * content script's own global, which a second injection into the same page
 * shares (background/schoolScripts.ts injects into tabs already open).
 */
const KEY = '__reisContentScriptStarted';

/** True the first time in a page, false after. */
export function claimFirstRun(): boolean {
  const g = globalThis as Record<string, unknown>;
  if (g[KEY]) return false;
  g[KEY] = true;
  return true;
}

/** For the dev server's hot reload, which runs `main()` again on purpose. */
export function releaseFirstRun(): void {
  delete (globalThis as Record<string, unknown>)[KEY];
}
