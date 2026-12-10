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
interface IsGroup {
  status: string;
  subjects: SubjectStatus[];
}
/** A Studijní plán: `sem` holds the semester's groups, `pools` the whole-plan ones. */
function studyPlan(
  semesters: number,
  at: number,
  sem: IsGroup[],
  pools: IsGroup[] = []
): StudyPlan {
  const g = (x: IsGroup, i: number) => ({
    name: `Skupina ${i + 1}`,
    statusDescription: x.status,
    subjects: x.subjects,
  });
  return {
    title: '',
    isFulfilled: false,
    creditsAcquired: 0,
    creditsRequired: 120,
    blocks: [
      ...Array.from({ length: semesters }, (_, i) => ({
        title: `${i + 1}. semestr`,
        groups: i + 1 === at ? sem.map(g) : [],
      })),
      { title: 'Skupiny předmětů pro celý plán', isWholePlanPool: true, groups: pools.map(g) },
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

describe('computeNeeds: the shapes of rows 5–7, on IS’s own numbers', () => {
  it('splits a credit group into done and picked, for the bar', () => {
    const plan: PlanGroups = {
      semester: 2,
      subPlans: [],
      groups: [group({ minCredits: 10, subjects: [subj('A', 2), subj('B', 3), subj('C', 6)] })],
    };
    const is = {
      status: 'NESPLNĚNA chybí 10 kreditů',
      subjects: [
        status('A', { credits: 2 }),
        status('B', { credits: 3 }),
        status('C', { credits: 6 }),
      ],
    };
    const [n] = computeNeeds(plan, [arch('A', 2)], [subj('B', 3)], studyPlan(4, 2, [is]));
    expect(n).toMatchObject({ unit: 'credits', min: 10, done: 2, picked: 3, missing: 5 });
    expect(n?.tone).toBe('short');
  });

  it('a group IS calls met collapses ("met"); met with a pick stays open ("ok")', () => {
    const plan: PlanGroups = {
      semester: 2,
      subPlans: [],
      groups: [
        group({ minCount: 1, subjects: [subj('A'), subj('B')] }),
        group({ minCount: 1, subjects: [subj('C'), subj('D')] }),
      ],
    };
    const sp = studyPlan(4, 2, [
      { status: 'SPLNĚNA', subjects: [status('A', { isFulfilled: true }), status('B')] },
      { status: 'NESPLNĚNA chybí 1 předmět', subjects: [status('C'), status('D')] },
    ]);
    const needs = computeNeeds(plan, [], [subj('C')], sp);
    expect(needs.map((n) => n.tone)).toEqual(['met', 'ok']);
  });

  it('a whole-plan group is grey before the last semester and red in it', () => {
    const groups = [group({ wholePlan: true, minCount: 1, subjects: [subj('X')] })];
    const pool = [{ status: 'NESPLNĚNA chybí 1 předmět', subjects: [status('X')] }];
    const early = computeNeeds(
      { semester: 2, subPlans: [], groups },
      [],
      [],
      studyPlan(4, 2, [], pool)
    );
    const last = computeNeeds(
      { semester: 4, subPlans: [], groups },
      [],
      [],
      studyPlan(4, 4, [], pool)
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
    const sp = studyPlan(4, 4, [{ status: 'NESPLNĚNA chybí 2 předměty', subjects: [status('A')] }]);
    expect(computeNeeds(plan, [], [], sp)[0]?.tone).toBe('short');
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

  it('two whole-plan groups each read their own Studijní plán group', () => {
    const plan: PlanGroups = {
      semester: 2,
      subPlans: [],
      groups: [
        group({ wholePlan: true, minCount: 1, subjects: [subj('P2')] }),
        group({ wholePlan: true, minCount: 1, subjects: [subj('Q2')] }),
      ],
    };
    const sp = studyPlan(
      4,
      2,
      [],
      [
        { status: 'SPLNĚNA', subjects: [status('P1', { isFulfilled: true }), status('P2')] },
        { status: 'NESPLNĚNA chybí 1 předmět', subjects: [status('Q2')] },
      ]
    );
    expect(computeNeeds(plan, [], [], sp).map((n) => n.missing)).toEqual([0, 1]);
  });

  it('a group with no subject to match gets no number from IS', () => {
    const plan: PlanGroups = {
      semester: 2,
      subPlans: [],
      groups: [group({ wholePlan: true, minCount: 1 })],
    };
    const sp = studyPlan(
      4,
      2,
      [],
      [{ status: 'NESPLNĚNA chybí 1 předmět', subjects: [status('P1')] }]
    );
    expect(computeNeeds(plan, [], [], sp)[0]).toMatchObject({
      known: false,
      missing: 0,
      tone: null,
    });
  });

  it('a placeholder group never takes the Studijní plán group of a real one', () => {
    const plan: PlanGroups = {
      semester: 2,
      subPlans: [],
      groups: [
        group({ wholePlan: true, minCount: 1, placeholderRows: 2 }),
        group({ wholePlan: true, minCount: 1, subjects: [subj('P1')] }),
      ],
    };
    const sp = studyPlan(
      4,
      2,
      [],
      [{ status: 'NESPLNĚNA chybí 1 předmět', subjects: [status('P1')] }]
    );
    const needs = computeNeeds(plan, [], [], sp);
    expect(needs.map((n) => [n.known, n.missing])).toEqual([[true, 1]]);
  });

  it('a group a current subject will fill is not drawn as met', () => {
    const plan: PlanGroups = {
      semester: 2,
      subPlans: [],
      groups: [group({ wholePlan: true, minCount: 1, subjects: [subj('X')] })],
    };
    const sp = studyPlan(
      4,
      2,
      [],
      [
        {
          status: 'NESPLNĚNA chybí 1 předmět',
          subjects: [status('X'), status('Y', { isEnrolled: true })],
        },
      ]
    );
    const [n] = computeNeeds(plan, [], [], sp);
    expect(n?.coveredByCurrent).toBe('Y');
    expect(n?.tone).toBe('later');
  });
});
