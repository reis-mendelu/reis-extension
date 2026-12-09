import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePlanGroups } from '../parsePlan';
import { parseSearchResults } from '../parseSearch';

const fixture = (name: string) => readFileSync(resolve(__dirname, '../__fixtures__', name), 'utf8');

describe('parsePlanGroups (_zobraz_plan)', () => {
  const plan = parsePlanGroups(fixture('plan.html'));

  it('names each sub-plan as IS titles it, without the study form', () => {
    expect(plan.subPlans).toEqual(['ZBOI Zaměření pro Otevřenou informatiku']);
  });

  it('reads the semester being registered from the group codes', () => {
    expect(plan.semester).toBe(4);
  });

  it('reads every group with its kind, minimum and whole-plan flag, sub-plans included', () => {
    expect(
      plan.groups.map((g) => [g.kind, g.minCount ?? null, g.wholePlan, g.subjects.length])
    ).toEqual([
      ['required', null, false, 2],
      ['elective', 2, false, 0],
      ['elective', 1, true, 1],
      ['elective', 4, false, 8],
    ]);
    expect(plan.groups[1]?.placeholderRows).toBe(5);
    expect(plan.groups[3]?.subPlan).toBe(true);
    expect(plan.groups[0]?.subPlan).toBe(false);
  });

  it('keeps the value IS posts for a plan row (id:5) and the subject data', () => {
    expect(plan.groups[0]?.subjects[0]).toEqual({
      subjectId: '167307',
      addValue: '167307:5',
      code: 'EBC-FJP',
      name: 'Formální jazyky a překladače',
      faculty: 'PEF',
      credits: 5,
    });
    expect(plan.groups[3]?.subjects.map((s) => s.code)).toContain('EBC-WAF');
  });
});

describe('parseSearchResults', () => {
  it('reads a cross-faculty search with the faculty from the Období column', () => {
    const results = parseSearchResults(fixture('search.html'));
    expect(results.map((r) => r.code)).toEqual(['KOP', 'PLA']);
    expect(results[1]).toEqual({
      subjectId: '169301',
      addValue: '169301',
      code: 'PLA',
      name: 'Plavání',
      faculty: 'CSA',
      credits: 0,
    });
  });

  it('is empty on a page with no results table', () => {
    expect(parseSearchResults(fixture('page.html'))).toEqual([]);
  });
});
