import { describe, expect, it } from 'vitest';
import { computeNeeds } from '../requirements';
import type { ArchRow, PlanGroup, PlanGroups, RegSubject } from '../../../api/registration/types';
import type { StudyPlan, SubjectStatus } from '../../../types/studyPlan';

const subj = (code: string, credits = 5): RegSubject => ({
  subjectId: code,
  addValue: `${code}:5`,
  code,
  name: code,
  faculty: 'PEF',
  credits,
});
const group = (over: Partial<PlanGroup>): PlanGroup => ({
  title: 'Skupina',
  kind: 'elective',
  wholePlan: false,
  subPlan: false,
  subjects: [],
  placeholderRows: 0,
  ...over,
});
const status = (code: string, over: Partial<SubjectStatus> = {}): SubjectStatus => ({
  id: '',
  code,
  name: code,
  credits: 5,
  type: '',
  isEnrolled: false,
  isFulfilled: false,
  enrollmentCount: 0,
  rawStatusText: '',
  ...over,
});
function studyPlan(semesters: number, pools: SubjectStatus[][]): StudyPlan {
  return {
    title: '',
    isFulfilled: false,
    creditsAcquired: 0,
    creditsRequired: 120,
    blocks: [
      ...Array.from({ length: semesters }, (_, i) => ({ title: `${i + 1}.`, groups: [] })),
      {
        title: 'Skupiny předmětů pro celý plán',
        isWholePlanPool: true,
        groups: pools.map((subjects, i) => ({
          name: `PV ${i + 1}`,
          statusDescription: '',
          minCount: 1,
          subjects,
        })),
      },
    ],
  };
}
const arch = (code: string, credits = 5): ArchRow => ({
  code,
  name: code,
  subjectId: code,
  faculty: 'PEF',
  required: false,
  credits,
  insertedAt: '',
  limit: null,
  rank: 1,
  rowId: '1',
  met: true,
  reasons: [],
  exemption: null,
});

describe('computeNeeds: the shapes of rows 5–7', () => {
  it('splits a credit group into done and picked, for the bar', () => {
    const plan: PlanGroups = {
      semester: 2,
      subPlans: [],
      groups: [group({ minCredits: 10, subjects: [subj('A', 2), subj('B', 3), subj('C', 6)] })],
    };
    const [n] = computeNeeds(plan, [arch('A', 2)], [subj('B', 3)], null);
    expect(n).toMatchObject({ unit: 'credits', min: 10, done: 2, picked: 3, missing: 5 });
    expect(n?.tone).toBe('short');
  });

  it('a group met by what is done collapses ("met"); met with a pick stays open ("ok")', () => {
    const plan: PlanGroups = {
      semester: 2,
      subPlans: [],
      groups: [
        group({ minCount: 1, subjects: [subj('A'), subj('B')] }),
        group({ minCount: 1, subjects: [subj('C'), subj('D')] }),
      ],
    };
    const needs = computeNeeds(plan, [arch('A')], [subj('C')], null);
    expect(needs.map((n) => n.tone)).toEqual(['met', 'ok']);
  });

  it('a whole-plan group is grey before the last semester and red in it', () => {
    const groups = [group({ wholePlan: true, minCount: 1, subjects: [subj('X')] })];
    const early = computeNeeds(
      { semester: 2, subPlans: [], groups },
      [],
      [],
      studyPlan(4, [[status('X')]])
    );
    const last = computeNeeds(
      { semester: 4, subPlans: [], groups },
      [],
      [],
      studyPlan(4, [[status('X')]])
    );
    expect(early[0]?.tone).toBe('later');
    expect(last[0]?.tone).toBe('urgent');
  });

  it('a semester group short of its minimum is amber, never red', () => {
    const plan: PlanGroups = {
      semester: 4,
      subPlans: [],
      groups: [group({ minCount: 2, subjects: [subj('A')] })],
    };
    expect(computeNeeds(plan, [], [], studyPlan(4, []))[0]?.tone).toBe('short');
  });

  it('numbers stacked whole-plan groups, and leaves a lone one unnumbered', () => {
    const two: PlanGroups = {
      semester: 2,
      subPlans: [],
      groups: [
        group({ minCount: 1, subjects: [subj('S')] }),
        group({ wholePlan: true, minCount: 1, subjects: [subj('X')] }),
        group({ wholePlan: true, minCount: 1, subjects: [subj('Y')] }),
      ],
    };
    expect(computeNeeds(two, [], [], null).map((n) => n.wholeOrdinal)).toEqual([null, 1, 2]);
    const one: PlanGroups = { semester: 2, subPlans: [], groups: two.groups.slice(0, 2) };
    expect(computeNeeds(one, [], [], null).map((n) => n.wholeOrdinal)).toEqual([null, null]);
  });

  it('two whole-plan groups with the same minimum each count their own pool group', () => {
    // Neither registrace group lists a subject: both fall back to the minimum,
    // and must not both claim the first pool (double counting).
    const plan: PlanGroups = {
      semester: 2,
      subPlans: [],
      groups: [group({ wholePlan: true, minCount: 1 }), group({ wholePlan: true, minCount: 1 })],
    };
    const sp = studyPlan(4, [[status('P1', { isFulfilled: true })], [status('P2'), status('Q2')]]);
    const needs = computeNeeds(plan, [], [], sp);
    expect(needs.map((n) => n.done)).toEqual([1, 0]);
  });

  it('a placeholder group never takes the pool group of a real one', () => {
    const plan: PlanGroups = {
      semester: 2,
      subPlans: [],
      groups: [
        group({ wholePlan: true, minCount: 1, placeholderRows: 2 }),
        group({ wholePlan: true, minCount: 1 }),
      ],
    };
    const sp = studyPlan(4, [[status('P1', { isFulfilled: true })]]);
    expect(computeNeeds(plan, [], [], sp).map((n) => n.done)).toEqual([1]);
  });

  it('an elective group with no minimum IS gave is not called optional', () => {
    const plan: PlanGroups = {
      semester: 2,
      subPlans: [],
      groups: [
        group({ subjects: [subj('A')] }),
        group({ kind: 'optional', subjects: [subj('B')] }),
      ],
    };
    expect(computeNeeds(plan, [], [], null).map((n) => n.tone)).toEqual(['met', null]);
  });

  it('a group a current subject will fill is not drawn as met', () => {
    const plan: PlanGroups = {
      semester: 2,
      subPlans: [],
      groups: [group({ wholePlan: true, minCount: 1, subjects: [subj('X')] })],
    };
    const sp = studyPlan(4, [[status('X'), status('Y', { isEnrolled: true })]]);
    const [n] = computeNeeds(plan, [], [], sp);
    expect(n?.coveredByCurrent).toBe('Y');
    expect(n?.tone).toBe('later');
  });
});
