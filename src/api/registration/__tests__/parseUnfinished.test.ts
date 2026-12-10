import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseUnfinished } from '../parseUnfinished';

// Real registrace.pl pages (8–9 Dec 2026), cut to IS's form, every person made up.
const fixture = (name: string) => readFileSync(resolve(__dirname, '../__fixtures__', name), 'utf8');

/**
 * IS's own "Neukončené předměty": subjects not finished in an earlier period
 * that must be enrolled again. reIS read the page and never showed the list.
 */
describe('parseUnfinished', () => {
  it("reads IS's table: code, name, faculty, the period it was left in, IS's note", () => {
    expect(parseUnfinished(fixture('page.html'))).toEqual([
      {
        code: 'EBC-AOS',
        name: 'Architektura operačních systémů',
        faculty: 'PEF',
        period: 'LS 2025/2026',
        note: 'Předmět může být zapsán do období LS 2026/2027.',
      },
    ]);
  });

  it('finds it on every Czech page IS answers with', () => {
    for (const name of ['add-again.html', 'add-mixed.html', 'plan.html', 'search.html']) {
      expect(parseUnfinished(fixture(name)).map((s) => s.code)).toEqual(['EBC-AOS']);
    }
  });

  it('is empty where IS shows no such table', () => {
    // The žádost form is a different page; reIS reads registrace.pl in Czech only.
    expect(parseUnfinished(fixture('zadost/form.html'))).toEqual([]);
    expect(parseUnfinished('<html><body><table></table></body></html>')).toEqual([]);
  });
});
