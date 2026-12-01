import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * CI's "Build web preview" runs scripts/check-phone-frame.ts with plain tsx,
 * outside Vite, where `import.meta.env` is undefined. utils/school reads it at
 * module load, so isPhoneFrame.ts must not import it (it takes the host as a
 * parameter instead). Vitest defines `import.meta.env`, so only a real tsx run
 * catches this: #817 went red in CI on exactly that.
 */
const ROOT = resolve(__dirname, '../../..');

describe('isPhoneFrame loads in plain Node', () => {
  it('builds the script under tsx, as check:phone-frame does', () => {
    const dir = mkdtempSync(join(tmpdir(), 'phone-frame-'));
    try {
      const probe = join(dir, 'probe.ts');
      const target = resolve(ROOT, 'src/mobile/isPhoneFrame.ts');
      writeFileSync(
        probe,
        `import { buildPhoneFrameScript } from ${JSON.stringify(target)};\n` +
          `console.log(buildPhoneFrameScript('is.mendelu.cz').includes('"is.mendelu.cz"') ? 'ok' : 'bad');\n`
      );
      const out = execFileSync(
        resolve(ROOT, 'node_modules/.bin/tsx'),
        ['--tsconfig', resolve(ROOT, 'tsconfig.app.json'), probe],
        { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
      );
      expect(out.trim()).toBe('ok');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
