import { describe, expect, it, vi } from 'vitest';
import {
  CONTENT_SCRIPT_FILE,
  injectIntoOpenTabs,
  syncSchoolScripts,
  type SchoolScriptsApi,
} from '../schoolScripts';

function fakeApi(origins: string[], registeredIds: string[] = []) {
  const registered = registeredIds.map((id) => ({ id }));
  const api = {
    permissions: { getAll: vi.fn(async () => ({ origins })) },
    scripting: {
      getRegisteredContentScripts: vi.fn(async () => registered),
      registerContentScripts: vi.fn(async (_scripts: { id: string }[]) => {}),
      unregisterContentScripts: vi.fn(async (_scripts: { id: string }[]) => {}),
      executeScript: vi.fn(async () => []),
    },
    tabs: { query: vi.fn(async () => [{ id: 7 }, { id: undefined }, { id: 9 }]) },
  };
  return api as typeof api & SchoolScriptsApi;
}

describe('syncSchoolScripts', () => {
  it('registers the content script for a granted school, on the same /auth/ pages', async () => {
    const api = fakeApi(['https://is.mendelu.cz/*', 'https://insis.vse.cz/*']);
    await syncSchoolScripts(api);
    expect(api.scripting.registerContentScripts).toHaveBeenCalledWith([
      {
        id: 'reis-school-vse',
        matches: [
          'https://insis.vse.cz/auth/',
          'https://insis.vse.cz/auth/?*',
          'https://insis.vse.cz/auth/index.pl*',
        ],
        js: [CONTENT_SCRIPT_FILE],
        runAt: 'document_start',
      },
    ]);
    expect(api.scripting.unregisterContentScripts).not.toHaveBeenCalled();
  });

  it('is idempotent: a school already registered is left alone', async () => {
    const api = fakeApi(['https://insis.vse.cz/*'], ['reis-school-vse']);
    await syncSchoolScripts(api);
    expect(api.scripting.registerContentScripts).not.toHaveBeenCalled();
  });

  it('unregisters a school whose permission was revoked, and only reIS school scripts', async () => {
    const api = fakeApi([], ['reis-school-czu', 'someone-else']);
    await syncSchoolScripts(api);
    expect(api.scripting.unregisterContentScripts).toHaveBeenCalledWith({
      ids: ['reis-school-czu'],
    });
  });

  it('registers nothing for MENDELU: its content script is static in the manifest', async () => {
    const api = fakeApi(['https://is.mendelu.cz/*']);
    await syncSchoolScripts(api);
    expect(api.scripting.registerContentScripts).not.toHaveBeenCalled();
  });

  it('two runs at once never register the same id twice', async () => {
    const api = fakeApi(['https://insis.vse.cz/*']);
    const registered: { id: string }[] = [];
    api.scripting.getRegisteredContentScripts.mockImplementation(async () => [...registered]);
    api.scripting.registerContentScripts.mockImplementation(async (s: { id: string }[]) => {
      registered.push(...s);
    });
    await Promise.all([syncSchoolScripts(api), syncSchoolScripts(api)]);
    expect(api.scripting.registerContentScripts).toHaveBeenCalledTimes(1);
  });
});

describe('injectIntoOpenTabs', () => {
  it('runs the content script in the IS tabs already open, since a registered one applies to new loads only', async () => {
    const api = fakeApi([]);
    await injectIntoOpenTabs(api, 'vse');
    expect(api.tabs.query).toHaveBeenCalledWith({
      url: [
        'https://insis.vse.cz/auth/',
        'https://insis.vse.cz/auth/?*',
        'https://insis.vse.cz/auth/index.pl*',
      ],
    });
    expect(api.scripting.executeScript).toHaveBeenCalledTimes(2);
    expect(api.scripting.executeScript).toHaveBeenCalledWith({
      target: { tabId: 7 },
      files: [CONTENT_SCRIPT_FILE],
    });
  });

  it('a tab that refuses the script does not stop the others', async () => {
    const api = fakeApi([]);
    api.scripting.executeScript.mockRejectedValueOnce(new Error('tab closed'));
    await expect(injectIntoOpenTabs(api, 'vse')).resolves.toBeUndefined();
    expect(api.scripting.executeScript).toHaveBeenCalledTimes(2);
  });
});
