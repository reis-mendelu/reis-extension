import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * "Instalace podle školy" (spec 2026-12-01, Q26: one admin card, daily
 * installs per school) is on the DESKTOP admin console only, as PR 6 of that
 * spec was scoped (2026-12-01): one card, where the partner numbers are read.
 * Putting it on the phone console is a separate step, not an accident of the
 * stats panel being shared. Both halves are pinned for that reason.
 *
 * The admin console is not a student-facing tree: App.tsx renders it before
 * the phone/desktop fork, and the phone branch is MobileAdminConsole.
 */
const read = (p: string) => readFileSync(resolve(process.cwd(), 'src', p), 'utf8');

describe('installs per school placement', () => {
  // AdminConsole.tsx returns MobileAdminConsole in its `if (isPhone)` branch
  // and the desktop layout after it: the card, and its load, belong after.
  it('components/AdminConsole/AdminConsole.tsx renders and loads it in the desktop branch only', () => {
    const code = read('components/AdminConsole/AdminConsole.tsx');
    const desktop = code.indexOf('data-testid="admin-console"');
    expect(desktop).toBeGreaterThan(code.indexOf('<MobileAdminConsole'));
    for (const use of ['<SchoolInstallsCard', 'loadAdminSchoolInstalls()']) {
      expect(code.slice(desktop), use).toContain(use);
      expect(code.slice(0, desktop), use).not.toContain(use);
    }
  });

  it.each([
    'components/AdminConsole/MobileAdminConsole.tsx',
    'components/AdminConsole/AdminStatsPanel.tsx',
  ])('%s does not (the phone console renders the stats panel too)', (file) => {
    expect(read(file)).not.toContain('SchoolInstallsCard');
    expect(read(file)).not.toContain('loadAdminSchoolInstalls');
  });
});
