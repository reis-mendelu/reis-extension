import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseStudyPlanDOM } from '../studyPlan';
import type { SubjectStatus } from '../../types/studyPlan';

/**
 * A subject's status cell on Kontrola plánu reads "SPLNĚNO (04.06.2026)" when
 * it is passed and "NESPLNĚNO" when it is not ("FULFILLED (06/11/2026)" /
 * "NOT FULFILLED" in English). "SPLNĚNO" is inside "NESPLNĚNO", so a substring
 * test showed a failed subject as passed.
 *
 * The fixtures are raw IS responses (B-OI, fetched 2026-09-23); EBC-AOS is the
 * real NESPLNĚNO row in them.
 */
const load = (name: string) =>
  new DOMParser().parseFromString(
    readFileSync(resolve(process.cwd(), `src/api/__tests__/fixtures/${name}`), 'utf8'),
    'text/html'
  );

const subjects = (name: string, lang: 'cz' | 'en'): SubjectStatus[] =>
  parseStudyPlanDOM(load(name), lang).blocks.flatMap((b) => b.groups.flatMap((g) => g.subjects));

const NOT_FULFILLED = { cz: 'NESPLNĚNO', en: 'NOT FULFILLED' } as const;
const FULFILLED = { cz: 'SPLNĚNO (', en: 'FULFILLED (' } as const;

for (const mode of ['by-plans', 'by-periods'] as const) {
  for (const lang of ['cz', 'en'] as const) {
    describe(`subject status, ${mode} ${lang}`, () => {
      const all = subjects(`study-plan-${mode}.two-plans.${lang}.html`, lang);

      it('shows a NESPLNĚNO subject as not fulfilled', () => {
        const aos = all.filter((s) => s.code === 'EBC-AOS');
        expect(aos.length).toBeGreaterThan(0);
        for (const s of aos) {
          expect(s.rawStatusText).toBe(NOT_FULFILLED[lang]);
          expect(s.isFulfilled).toBe(false);
          expect(s.fulfillmentDate).toBeUndefined();
        }
      });

      it('still shows a SPLNĚNO subject as fulfilled, with its date', () => {
        const passed = all.filter((s) => s.rawStatusText.startsWith(FULFILLED[lang]));
        expect(passed.length).toBeGreaterThan(0);
        for (const s of passed) {
          expect(s.isFulfilled).toBe(true);
          expect(s.fulfillmentDate).toBeTruthy();
        }
      });
    });
  }
}
