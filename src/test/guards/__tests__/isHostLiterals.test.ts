import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { countIsHostLiterals } from '../isHostLiterals';

// The ratchet in isHostFollowsSchool.test.ts is only as good as this counter:
// one that missed a template literal would pass with the host still in it.
let root = '';
const write = (file: string, text: string) => {
  const path = join(root, file);
  mkdirSync(join(path, '..'), { recursive: true });
  writeFileSync(path, text);
};

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
});

describe('countIsHostLiterals', () => {
  it('counts strings, templates, regexes and JSX text, not comments', () => {
    root = mkdtempSync(join(tmpdir(), 'is-host-'));
    write(
      'src/a.tsx',
      [
        '// read on is.mendelu.cz, 2026',
        '/* is.mendelu.cz */',
        "const a = 'https://is.mendelu.cz/auth/';",
        'const b = `https://is.mendelu.cz/${a}`;',
        'const c = `${a}https://is.mendelu.cz/x/${a}`;',
        'const d = /is.mendelu.cz/;',
        'const e = <p>is.mendelu.cz</p>;',
        'const f = /^is\\.mendelu\\.cz$/i;',
        "const g = new RegExp('is\\\\.mendelu\\\\.cz');",
        "const h = 'webiskam.mendelu.cz';",
      ].join('\n')
    );
    expect(countIsHostLiterals(root)).toEqual({ 'src/a.tsx': 7 });
  });

  it('counts any case, more extensions, and capacitor/', () => {
    root = mkdtempSync(join(tmpdir(), 'is-host-'));
    write('src/a.jsx', "const a = 'https://IS.MENDELU.CZ/';");
    write('src/b.cjs', "module.exports = 'is.mendelu.cz';");
    write('src/x/test/c.ts', "const c = 'is.mendelu.cz';");
    write('capacitor/main.tsx', "const d = 'is.mendelu.cz';");
    expect(countIsHostLiterals(root)).toEqual({
      'src/a.jsx': 1,
      'src/b.cjs': 1,
      'src/x/test/c.ts': 1,
      'capacitor/main.tsx': 1,
    });
  });

  it('counts data files and skips tests and fixtures', () => {
    root = mkdtempSync(join(tmpdir(), 'is-host-'));
    write('src/pois.json', '{"url":"https://is.mendelu.cz","b":"is.mendelu.cz"}');
    write('src/x/__tests__/a.test.ts', "const a = 'is.mendelu.cz';");
    write('src/x/a.test.ts', "const a = 'is.mendelu.cz';");
    write('src/x/fixtures/a.ts', "const a = 'is.mendelu.cz';");
    write('src/test/guards/a.ts', "const a = 'is.mendelu.cz';");
    write('src/notes.md', 'is.mendelu.cz');
    write('src/a.svg', '<a href="https://is.mendelu.cz"/>');
    write('src/b.webmanifest', '{"start_url":"https://is.mendelu.cz"}');
    expect(countIsHostLiterals(root)).toEqual({
      'src/pois.json': 2,
      'src/a.svg': 1,
      'src/b.webmanifest': 1,
    });
  });
});
