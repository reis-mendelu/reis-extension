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
  it('components/AdminConsole/AdminConsole.tsx renders SchoolInstallsCard', () => {
    expect(read('components/AdminConsole/AdminConsole.tsx')).toContain('<SchoolInstallsCard');
  });

  it.each([
    'components/AdminConsole/MobileAdminConsole.tsx',
    'components/AdminConsole/AdminStatsPanel.tsx',
  ])('%s does not (the phone console renders the stats panel too)', (file) => {
    expect(read(file)).not.toContain('SchoolInstallsCard');
  });
});
