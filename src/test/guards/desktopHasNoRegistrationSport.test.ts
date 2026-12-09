import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Sport in Registrace předmětů is on the PHONE tree only, for now, like the
 * rest of registration (desktopHasNoRegistration.test.ts).
 *
 * Reason: registration v1 is phone first (decision 11 of
 * docs/superpowers/specs/2026-12-09-subject-registration-design.md); the
 * extension gets the Sport card together with the Registrace and Přidat
 * screens, which it does not have yet. The rules (data/csaSports.ts,
 * services/registration/sportRules.ts) and the slice are shared already and
 * are not listed: the extension will reuse them.
 */
const SRC = resolve(process.cwd(), 'src');
const DIR = 'components/mobile/registration/sport';

const PHONE_ONLY = [
  'components/mobile/registration/sport/SportCard.tsx',
  'components/mobile/registration/sport/SportCreditWarning.tsx',
  'components/mobile/registration/sport/SportDetailSheet.tsx',
  'components/mobile/registration/sport/SportPickedList.tsx',
  'components/mobile/registration/sport/SportPlaces.tsx',
  'components/mobile/registration/sport/SportRow.tsx',
  'components/mobile/registration/sport/SportRulesCard.tsx',
  'components/mobile/registration/sport/SportSheet.tsx',
  'components/mobile/registration/sport/sportText.ts',
  'components/mobile/registration/sport/useSportView.ts',
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

describe('registration sport placement', () => {
  it('lists every file of the phone folder', () => {
    const onDisk = readdirSync(join(SRC, DIR))
      .filter((n) => /\.(ts|tsx)$/.test(n))
      .map((n) => `${DIR}/${n}`)
      .sort();
    expect(onDisk).toEqual([...PHONE_ONLY].sort());
  });

  it('nothing outside the phone tree imports them', () => {
    const offenders = walk(SRC)
      .map((p) => relative(SRC, p))
      .filter((p) => !p.startsWith('components/mobile/') && !p.startsWith('test/guards/'))
      .filter((p) => readFileSync(join(SRC, p), 'utf8').includes('registration/sport/'));
    expect(offenders).toEqual([]);
  });

  it('the phone reaches Sport from Přidat and the 8d warning from Registrace', () => {
    const read = (f: string) => readFileSync(join(SRC, f), 'utf8');
    expect(read('components/mobile/registration/RegistrationAddSheet.tsx')).toContain('<SportCard');
    expect(read('components/mobile/registration/RegistrationSheet.tsx')).toContain(
      '<SportCreditWarning'
    );
  });

  it('the phone sheet host opens the Sport screen and its detail', () => {
    const host = readFileSync(join(SRC, 'components/mobile/sheets/SheetHost.tsx'), 'utf8');
    expect(host).toContain("case 'registrationSport'");
    expect(host).toContain("case 'registrationSportDetail'");
  });
});
