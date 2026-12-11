import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const read = (p: string) => readFileSync(resolve(process.cwd(), p), 'utf8');

/**
 * Novinky is one chronological list on both trees (Dominik, 10 Dec 2026):
 * the phone's sheet and the extension's bell render the same NovinkyList from
 * the same useNovinky, and both bells count its bold rows. Pinned so a later
 * change to one surface cannot quietly bring back sections on the other.
 */
describe('Novinky: one list on both trees', () => {
  it.each([
    'src/components/mobile/sheets/NotificationsSheet.tsx',
    'src/components/Notifications/NotificationDropdown.tsx',
  ])('%s renders NovinkyList', (file) => {
    expect(read(file)).toContain('<NovinkyList');
    expect(read(file)).not.toContain('AlertSections');
  });

  it.each([
    'src/components/mobile/screens/HeaderActions.tsx',
    'src/components/NotificationFeed.tsx',
  ])('%s counts the bold rows of useNovinky', (file) => {
    expect(read(file)).toContain('useNovinky()');
  });

  // The first feed the history records dates its posts by publication. It is
  // the student's filtered list, so the saved society choices must be in the
  // store first, or a post they let in a moment later would lose that date.
  it('reads the history only after the saved society choices', () => {
    const store = read('src/store/useAppStore.ts');
    expect(store).toMatch(
      /hydrateSocietyPrefs\(\)\.finally\(\(\) => s2\.hydrateNovinkyHistory\(\)\)/
    );
    expect(store.match(/hydrateNovinkyHistory\(/g)).toHaveLength(1);
  });
});
