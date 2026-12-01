import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * "Pomozte reIS s vaší školou" (sending every IS page for a school) is on the
 * EXTENSION tree only, deliberately.
 *
 * It exists for schools reIS derives from the shared UIS logic (UIS spec §1),
 * and only the extension runs at other schools: the phone apps are MENDELU's
 * (spec Q6), a full-tier school, where the row would never show. The per-screen
 * send ("Poslat nám tuto stránku") is on both trees and stays there.
 *
 * Both halves are pinned, by path, so the tree-parity hook can clear these
 * files: the desktop mounts the row (Profil popup) and the sheet (AppOverlays);
 * nothing under the phone tree imports either.
 */
const src = resolve(process.cwd(), 'src');
const read = (p: string) => readFileSync(join(src, p), 'utf8');

function files(dir: string): string[] {
  return readdirSync(join(src, dir)).flatMap((name) => {
    const rel = join(dir, name);
    if (statSync(join(src, rel)).isDirectory()) return name === '__tests__' ? [] : files(rel);
    return /\.tsx?$/.test(name) ? [rel] : [];
  });
}

describe('the whole-school send is extension-only', () => {
  it('the extension mounts it: the Profil row and the sheet', () => {
    expect(read('components/Sidebar/ProfilePopup.tsx')).toContain('<SchoolPagesRow');
    expect(read('components/AppOverlays.tsx')).toContain('<SchoolPagesDialog');
  });

  it('the sheet says it is extension-only and points here', () => {
    expect(read('components/SendPage/SchoolPagesDialog.tsx')).toContain(
      'schoolPagesAreExtensionOnly.test.ts'
    );
  });

  it('the row shows at a derived school only', () => {
    expect(read('components/Sidebar/Profile/SchoolPagesRow.tsx')).toContain(
      "currentSchool.tier !== 'derived'"
    );
  });

  it('nothing in the phone tree uses it', () => {
    const phone = [...files('components/mobile'), ...files('mobile')];
    const offenders = phone.filter((f) => /SchoolPages(Row|Dialog)|openSchoolPages/.test(read(f)));
    expect(offenders).toEqual([]);
  });
});
