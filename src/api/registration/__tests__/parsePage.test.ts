import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseRegistrationPage } from '../parsePage';

// Real registrace.pl pages (8–9 Dec 2026), cut to IS's form, every person made up.
const fixture = (name: string) =>
  readFileSync(resolve(__dirname, '../__fixtures__', name), 'utf8');

describe('parseRegistrationPage', () => {
  const page = parseRegistrationPage(fixture('page.html'));

  it('reads both window tables: the open ones and the announced ones', () => {
    const open = page.windows.filter((w) => w.open).map((w) => w.faculty);
    const future = page.windows.filter((w) => !w.open).map((w) => w.faculty);
    expect(open).toEqual(['ZF', 'RE', 'CSA', 'AF']);
    expect(future).toEqual(['FRRMS', 'ICV', 'LDF', 'PEF']);
    const pef = page.windows.find((w) => w.faculty === 'PEF');
    expect(pef).toMatchObject({ start: '09.12.2026 02:45', end: '20.12.2026 23:59' });
  });

  it('reads the arch: rank, limit, insert time, and which rows can be removed', () => {
    const fjp = page.arch?.find((r) => r.code === 'EBC-FJP');
    expect(fjp).toMatchObject({
      name: 'Formální jazyky a překladače',
      subjectId: '167307',
      faculty: 'PEF',
      required: true,
      credits: 5,
      insertedAt: '05.12.2026 20:54:50',
      limit: null,
      rank: 82,
      rowId: null,
    });
    const lez = page.arch?.find((r) => r.code === 'LEZ');
    expect(lez).toMatchObject({ required: false, limit: 66, rank: 1, rowId: '3255972' });
  });

  it('keeps the arch period IS hands back (empty on a bare GET)', () => {
    expect(page.predaneObdobi).toBe('');
    expect(parseRegistrationPage(fixture('add-mixed.html')).predaneObdobi).toBe('829');
  });

  it('reads the red lines above the arch with &nbsp; turned into spaces', () => {
    const mixed = parseRegistrationPage(fixture('add-mixed.html'));
    expect(mixed.messages).toEqual([
      'EBC-WGD Webová grafika a design: Předmět je z katalogu PEF a bude jej možné přidat od 09.12.2026 02:45.',
    ]);
    const pla = mixed.arch?.find((r) => r.code === 'PLA');
    expect(pla).toMatchObject({ limit: 20, rank: 25, rowId: '3262272' });
  });

  it('has no arch on a page without the Pořadí table (lang=en, or signed out)', () => {
    expect(parseRegistrationPage(fixture('english-no-arch.html')).arch).toBeNull();
    expect(parseRegistrationPage('<html><body>Přihlášení</body></html>').arch).toBeNull();
  });
});
