import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { StudyPlan, SubjectStatus } from '@/types/studyPlan';
import { splitGroup } from '../groupSplit';
import { getSemesterState } from '../utils';

const root = resolve(__dirname, '../../../..');
const readJson = (path: string) => JSON.parse(readFileSync(resolve(root, path), 'utf-8'));

// The anonymised ČZU replay (real IS markup, #815): its language group is a
// whole catalogue printed inline, 37-40 rows, of which the student took one.
const czu = readJson('scripts/lib/__tests__/__golden__/replay.czu.json').data.studyPlan as {
  cz: StudyPlan;
  en: StudyPlan;
};

const MENDELU_GOLDENS = [
  'study-plan-by-periods.two-plans',
  'study-plan-by-plans.two-plans',
  'study-plan-by-plans.three-plans',
  'study-plan-zameranis',
];

/** Every plan a golden holds, whatever its shape (one plan, cz/en, or a list). */
function plansIn(value: unknown): StudyPlan[] {
  if (!value || typeof value !== 'object') return [];
  if (Array.isArray(value)) return value.flatMap(plansIn);
  if ('blocks' in value && Array.isArray((value as StudyPlan).blocks)) return [value as StudyPlan];
  return Object.values(value).flatMap(plansIn);
}

const counted = (plan: StudyPlan, blockIndex: number) =>
  plan.blocks[blockIndex]!.groups.flatMap((g) => splitGroup(g).subjects);

describe('splitGroup: a fulfilled group folds the subjects nobody took', () => {
  it('keeps ČZU semester 3 to what the student has, in both languages', () => {
    for (const plan of [czu.cz, czu.en]) {
      const subjects = counted(plan, 2);
      expect(subjects.length).toBe(8);
      expect(subjects.filter((s) => s.isFulfilled).length).toBe(2);
      const language = splitGroup(plan.blocks[2]!.groups[1]!);
      expect(language.subjects.length).toBe(2);
      expect(language.options?.length).toBe(38);
    }
  });

  it('leaves a group that is not fulfilled alone: its rows are still choices', () => {
    const open = czu.cz.blocks[2]!.groups[2]!;
    expect(splitGroup(open)).toEqual({ subjects: open.subjects });
  });

  it('reads ČZU semester 2 as past once its catalogue is folded', () => {
    expect(getSemesterState(czu.cz.blocks[1]!)).toBe('past');
  });

  it('keeps a failed attempt in view: it was taken, not skipped', () => {
    const failed: SubjectStatus = {
      ...czu.cz.blocks[2]!.groups[1]!.subjects[5]!,
      isFulfilled: false,
      isEnrolled: false,
      enrollmentCount: 1,
    };
    const group = { ...czu.cz.blocks[2]!.groups[1]!, subjects: [failed] };
    expect(splitGroup(group).subjects).toEqual([failed]);
  });

  it("passes VŠE's own options through untouched", () => {
    const group = {
      name: 'Skupina předmětů volitelných',
      statusDescription: 'SPLNĚNA',
      subjects: [],
      options: czu.cz.blocks[2]!.groups[1]!.subjects.slice(0, 2),
    };
    expect(splitGroup(group)).toEqual({ subjects: [], options: group.options });
  });

  it.each(MENDELU_GOLDENS)('changes nothing in the MENDELU golden %s', (name) => {
    const golden = readJson(`src/api/__tests__/golden/__golden__/studyPlan.${name}.json`);
    const plans = plansIn(golden);
    expect(plans.length).toBeGreaterThan(0);
    for (const plan of plans)
      for (const block of plan.blocks)
        for (const group of block.groups)
          expect(splitGroup(group)).toEqual({ subjects: group.subjects });
  });
});
