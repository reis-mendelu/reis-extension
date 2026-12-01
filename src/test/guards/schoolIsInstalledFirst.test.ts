import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Every entry point installs the school in its FIRST import (utils/school.ts).
 * `BASE_URL` and the URLs built from it are module constants, so a module that
 * reads the school above the install freezes MENDELU's host — and then
 * `installSchool` throws at every other school, while MENDELU (the default)
 * boots fine. CI runs only MENDELU, so nothing else would notice.
 */
const ROOT = resolve(__dirname, '../../..');
const read = (f: string) => readFileSync(resolve(ROOT, f), 'utf8');
const firstImport = (f: string) => read(f).match(/^import\s[^;]*;/m)?.[0];

const ENTRIES: Record<string, string> = {
  'src/entrypoints/content.ts': "import '@/injector/installSchoolFromPage';",
  'src/entrypoints/main/frame.ts': "import './installSchoolFromUrl';",
  'src/entrypoints/background.ts': "import '@/utils/installSchoolMendelu';",
  // The toolbar popup: outside any school's page; its counters name their school.
  'src/entrypoints/popup/main.tsx': "import '@/utils/installSchoolMendelu';",
  'capacitor/main.capacitor.tsx': "import '@/utils/installSchoolMendelu';",
  'dev/main.web.tsx': "import '@/utils/installSchoolMendelu';",
};

describe('the school is installed first', () => {
  it.each(Object.entries(ENTRIES))('%s', (file, install) => {
    expect(firstImport(file)).toBe(install);
  });

  it('the extension iframe loads frame.ts, not main.tsx', () => {
    expect(read('src/entrypoints/main/index.html')).toContain('src="./frame.ts"');
  });

  it('reIS for Claude installs MENDELU right after its globals', () => {
    const imports = read('mcp/server.ts').match(/^import\s[^;]*;/gm) ?? [];
    expect(imports[0]).toContain("from './globals'");
    expect(imports[1]).toBe("import '../src/utils/installSchoolMendelu';");
  });
});

describe('the frame reads ?school=', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it.each([
    ['?school=czu', 'czu'],
    ['', 'mendelu'],
    ['?school=__proto__', 'mendelu'],
  ])('%s installs %s', async (search, id) => {
    window.history.replaceState(null, '', `/main.html${search}`);
    vi.resetModules();
    await import('../../entrypoints/main/installSchoolFromUrl');
    const { currentSchool } = await import('../../utils/school');
    expect(currentSchool.id).toBe(id);
  });
});

describe('the content script reads the page host', () => {
  it('installs the school whose IS the page is', async () => {
    vi.stubGlobal('location', { hostname: 'is.czu.cz' } as Location);
    try {
      vi.resetModules();
      await import('../../injector/installSchoolFromPage');
      const { currentSchool } = await import('../../utils/school');
      expect(currentSchool.id).toBe('czu');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
