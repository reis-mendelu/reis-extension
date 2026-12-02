import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Podpořit reIS is on the PHONE/iPad tree only.
 *
 * Dominik 2026-12-01: cut the extension for now. The extension gets no link,
 * no badge and no counter; a Stripe or Ko-fi link there is a later decision
 * (spec docs/superpowers/specs/2026-12-01-podporit-reis-design.md, "Not in
 * this version"). Both halves are pinned here, so a later "let's just reuse
 * the chip" is a failing test and not a quiet second entry.
 *
 * The other half has a store reason: on the phones a payment must go through
 * the store's own billing (Apple 3.1.1, Google Play Payments §4), so no file on
 * the phone tree may name another way to pay.
 *
 * The files below are the feature, named so the tree-parity Stop hook treats
 * them as the decided divergence they are.
 */
const PHONE_FILES = [
  'src/components/mobile/screens/profile/SupportChip.tsx',
  'src/components/mobile/screens/profile/ProfileIdentity.tsx',
  'src/components/mobile/sheets/SupportSheet.tsx',
  'src/components/mobile/sheets/supportPrice.ts',
  'src/components/mobile/sheets/SheetHost.tsx',
  'src/mobile/support.ts',
  'src/mobile/supportResume.ts',
  'src/mobile/supportGrant.ts',
  'src/mobile/purchases.ts',
  'src/mobile/purchasesNative.ts',
  'src/mobile/purchasesDevStub.ts',
  'capacitor/startApp.ts',
  // Step 2: the support rows in Novinky and the bell's count of them.
  'src/components/mobile/sheets/SupportAppealRow.tsx',
  'src/components/mobile/sheets/NotificationsSheet.tsx',
  'src/components/mobile/screens/HeaderActions.tsx',
  'src/mobile/supportAppeal.ts',
];

/**
 * Shared state the extension carries but never fills: the slice (it imports
 * only the product TYPE from mobile/purchases) and the sheet kind in the
 * union. Nothing on the desktop tree reads either.
 */
const SHARED_STATE = new Set([
  'src/store/slices/createSupportSlice.ts',
  'src/store/types.ts',
  // Step 2's pure rules and their switch: dates in, a row out, no UI.
  'src/utils/supportAppeal.ts',
  'src/utils/supportAppealSwitch.ts',
  'src/utils/supportRowVisible.ts',
]);

const root = process.cwd();
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === '__tests__' ? [] : walk(p);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : [];
  });
}

const rel = (p: string) => relative(root, p);
const phoneTree = (p: string) =>
  p.startsWith('src/components/mobile/') ||
  p.startsWith('src/mobile/') ||
  p.startsWith('capacitor/');

describe('Podpořit reIS is phone-only', () => {
  it('the phone has the chip in Profil and the sheet on the stack', () => {
    expect(read('src/components/mobile/screens/profile/ProfileIdentity.tsx')).toContain(
      '<SupportChip />'
    );
    expect(read('src/components/mobile/sheets/SheetHost.tsx')).toContain("case 'support':");
    for (const f of PHONE_FILES) expect(() => read(f), f).not.toThrow();
  });

  it('nothing outside the phone tree reaches the chip, the sheet or the purchase code', () => {
    const offenders = walk(resolve(root, 'src'))
      .map(rel)
      .filter((p) => !phoneTree(p) && !SHARED_STATE.has(p))
      .filter((p) =>
        /SupportChip|SupporterHeart|SupportSheet|SupportAppealRow|visibleSupportRow|supportRow|mobile\/support(Appeal)?'|mobile\/purchases|kind: 'support'/.test(
          read(p)
        )
      );
    expect(offenders).toEqual([]);
  });

  it('the shared slice imports the purchase code as a type only', () => {
    expect(read('src/store/slices/createSupportSlice.ts')).toMatch(
      /^import type \{ SupportProduct \} from '\.\.\/\.\.\/mobile\/purchases';$/m
    );
  });

  it("the phone's Novinky has the support row, and its bell counts it", () => {
    expect(read('src/components/mobile/sheets/NotificationsSheet.tsx')).toContain(
      '<SupportAppealRow />'
    );
    expect(read('src/components/mobile/screens/HeaderActions.tsx')).toContain('supportRowSeenId');
  });

  it.each([
    'src/components/Notifications/NotificationDropdown.tsx',
    'src/components/NotificationFeed.tsx',
    'src/components/Notifications/NotificationRow.tsx',
  ])("the extension's bell (%s) has no support row", (file) => {
    expect(read(file)).not.toMatch(/SupportAppeal|supportRow|supportAppeal/);
  });

  it('the extension profile popup has no support link', () => {
    const popup = read('src/components/Sidebar/ProfilePopup.tsx');
    expect(popup).not.toMatch(/Podpo[řr]|SupportLink|stripe/i);
  });

  it('only the native adapter imports the purchase plugin, and only dynamically', () => {
    const importers = [...walk(resolve(root, 'src')), ...walk(resolve(root, 'capacitor'))]
      .map(rel)
      .filter((p) => read(p).includes('@capgo/native-purchases'));
    expect(importers).toEqual(['src/mobile/purchasesNative.ts']);
    const native = read('src/mobile/purchasesNative.ts');
    expect(native).toContain("import('@capgo/native-purchases')");
    expect(native).not.toMatch(/^import .*native-purchases/m);
    expect(read('src/mobile/purchases.ts')).toContain("import('./purchasesNative')");
  });

  it('no file on the phone tree names another way to pay', () => {
    const offenders = [
      ...walk(resolve(root, 'src/components/mobile')),
      ...walk(resolve(root, 'src/mobile')),
    ]
      .map(rel)
      .filter((p) =>
        /stripe\.com|ko-fi\.com|buymeacoffee|paypal\.(me|com)|patreon\.com|revolut\.me/i.test(
          read(p)
        )
      );
    expect(offenders).toEqual([]);
  });

  it('installs before the demo return: App Review finds and buys the products in the demo', () => {
    const src = read('capacitor/startApp.ts');
    const install = src.indexOf('installSupport();');
    expect(install).toBeGreaterThan(-1);
    expect(install).toBeLessThan(src.indexOf('if (demo) return;'));
  });
});
