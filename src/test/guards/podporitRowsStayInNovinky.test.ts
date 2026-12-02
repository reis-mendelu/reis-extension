import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Podpořit reIS's Novinky rows (step 2: the launch row, the appeal, the expiry
 * notice) stay Novinky rows. Dominik, 2026-12-02:
 *
 * - None of them ever becomes a system notification. Novinky's news rows are
 *   posted 1:1 (utils/novinky/pushPlan.ts); these are made on the device and
 *   are not an input to it, which is the exception written down here.
 * - The expiry notice is a row, not a pop-up sheet: the critical-update pop-up
 *   stays the only phone message outside Novinky (extensionHasNoAppUpdate.test.ts).
 * - The copy is short and never calls the purchase a gift or a subscription:
 *   it is a sale of a badge (spec glossary, "Podpora").
 */
const root = process.cwd();
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === '__tests__' ? [] : walk(p);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : [];
  });
}

const SUPPORT = /supportRow|SupportAppeal|supportAppeal|supporterUntil|SUPPORT_APPEAL/;

describe("Podpořit reIS's rows stay in Novinky", () => {
  it.each([
    'src/utils/novinky/pushPlan.ts',
    'src/mobile/novinkyNotifications.ts',
    'src/mobile/novinkyPost.ts',
    'src/mobile/novinkyRecord.ts',
    'src/mobile/novinkyTaps.ts',
    'src/mobile/backgroundCheck.ts',
    'src/mobile/backgroundCheckNative.ts',
    'src/mobile/backgroundAnnounce.ts',
  ])('%s never sees them, so they are never posted', (file) => {
    expect(read(file)).not.toMatch(SUPPORT);
  });

  it('no push kind for them, and the exception is written down', () => {
    const plan = read('src/utils/novinky/pushPlan.ts');
    const kinds = plan.match(/export type PushKind = ([^;]+);/)?.[1];
    expect(kinds, 'PushKind not found in pushPlan.ts').toBeDefined();
    expect(kinds).not.toMatch(/support|appeal|expiry/i);
    expect(plan).toContain('podporitRowsStayInNovinky.test.ts');
  });

  it('nothing schedules a local notification about them', () => {
    const offenders = walk(resolve(root, 'src'))
      .map((p) => relative(root, p))
      .filter((p) => SUPPORT.test(read(p)) && /LocalNotifications/.test(read(p)));
    expect(offenders).toEqual([]);
  });

  it('only Novinky renders the row: no pop-up, no dialog', () => {
    const users = walk(resolve(root, 'src'))
      .map((p) => relative(root, p))
      .filter((p) => /<SupportAppealRow\b/.test(read(p)));
    expect(users).toEqual(['src/components/mobile/sheets/NotificationsSheet.tsx']);
    expect(read('src/components/mobile/sheets/SupportAppealRow.tsx')).not.toMatch(
      /role="dialog"|<dialog|Sheet size|createPortal/
    );
  });
});

describe("the rows' copy", () => {
  const rows = (lang: 'cs' | 'en') =>
    (
      JSON.parse(read(`src/i18n/locales/${lang}.json`)) as {
        mobile: { support: { row: Record<string, string> } };
      }
    ).mobile.support.row;

  it('says what Dominik agreed, word for word', () => {
    expect(rows('cs').launch).toBe('reIS teď můžeš podpořit');
    expect(rows('cs').expiry).toBe('Tvůj odznak vypršel. Díky za podporu.');
    expect(rows('cs').renew).toBe('Obnovit');
    expect(rows('cs').later).toBe('Teď ne');
  });

  it('every row is one short line, in both languages', () => {
    for (const lang of ['cs', 'en'] as const) {
      const r = rows(lang);
      expect(Object.keys(r).sort()).toEqual(
        ['appeal', 'expiry', 'later', 'launch', 'renew', 'support'].sort()
      );
      for (const k of ['launch', 'appeal', 'expiry'])
        expect(r[k]!.length, `${lang} ${k}`).toBeLessThanOrEqual(50);
    }
  });

  it('never a gift, a collection or a subscription', () => {
    const cs = Object.values(rows('cs')).join(' ');
    const en = Object.values(rows('en')).join(' ');
    expect(cs).not.toMatch(/\bdar|sbírk|příspěv|předplat/i);
    expect(en).not.toMatch(/donat|gift|contribut|subscri|charity/i);
  });
});
