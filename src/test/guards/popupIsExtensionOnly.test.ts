import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The toolbar popup is the BROWSER EXTENSION's, by decision (spec 2026-12-01,
 * section 2): it opens IS and switches reIS on at another UIS school by
 * granting that school's optional host. The phone and iPad have no toolbar,
 * and the apps stay MENDELU-only (Q6), so neither tree renders it and no
 * mobile file may import it.
 *
 * Its files, named so the tree-parity hook knows the divergence is decided:
 *   popup/PopupApp.tsx, popup/popupView.ts, popup/popupBrowser.ts,
 *   popup/startPopup.tsx, entrypoints/popup/main.tsx, entrypoints/popup/index.html
 */
const ROOT = resolve(__dirname, '../../..');
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf8');

const POPUP_FILES = [
  'src/popup/PopupApp.tsx',
  'src/popup/popupView.ts',
  'src/popup/popupBrowser.ts',
  'src/popup/startPopup.tsx',
  'src/entrypoints/popup/main.tsx',
  'src/entrypoints/popup/index.html',
];

/** Files under `paths` whose text matches `pattern` (git grep: the working tree, untracked included). */
function grep(pattern: string, paths: string[]): string[] {
  try {
    return execFileSync('git', ['grep', '-lE', '--untracked', pattern, '--', ...paths], {
      cwd: ROOT,
      encoding: 'utf8',
    })
      .split('\n')
      .filter(Boolean);
  } catch (e) {
    // git grep exits 1 when nothing matches; anything else must fail the guard,
    // or it would pass without having searched.
    if ((e as { status?: number }).status === 1) return [];
    throw e;
  }
}

describe('the toolbar popup is extension-only', () => {
  it.each(POPUP_FILES)('%s exists', (file) => {
    expect(existsSync(resolve(ROOT, file))).toBe(true);
  });

  it('is the manifest popup, instead of the app page that rendered as an empty square', () => {
    expect(read('wxt.config.ts')).toContain("default_popup: 'popup.html'");
  });

  it('no file of the phone tree or the apps imports it', () => {
    const importsPopup = `from ['"](@/|(\\.\\./)+)popup/`;
    expect(
      grep(importsPopup, ['src/components/mobile', 'src/mobile', 'capacitor', 'src/App.tsx'])
    ).toEqual([]);
  });

  // `screen_popup` has no phone half: screenSignalsHaveBothTrees.test.ts lets it
  // through, so its one call site is pinned here.
  it('counts the popup where it is shown, and nowhere else', () => {
    expect(read('src/popup/startPopup.tsx')).toContain("'screen_popup'");
    const elsewhere = grep("'screen_popup'", ['src', 'capacitor']).filter(
      (f) =>
        f !== 'src/popup/startPopup.tsx' &&
        f !== 'src/api/featureUsage.ts' &&
        f !== 'src/background/popupCounts.ts' && // the labels the background accepts
        !f.startsWith('src/test/') &&
        !f.includes('__tests__')
    );
    expect(elsewhere).toEqual([]);
  });
});
