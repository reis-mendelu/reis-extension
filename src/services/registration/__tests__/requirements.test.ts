import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePlanGroups } from '../../../api/registration/parsePlan';
import { parseRegistrationPage } from '../../../api/registration/parsePage';
import { computeNeeds, stillMissing } from '../requirements';
import type { StudyPlan } from '../../../types/studyPlan';

const fixture = (n: string) =>
  readFileSync(resolve(__dirname, '../../../api/registration/__fixtures__', n), 'utf8');

const plan = parsePlanGroups(fixture('plan.html'));
const arch = parseRegistrationPage(fixture('page.html')).arch ?? [];
const pick = (code: string) => {
  const s = plan.groups.flatMap((g) => g.subjects).find((x) => x.code === code)!;
  return s;
};

function studyPlan(semesters: number, current: { code: string; name: string }): StudyPlan {
  return {
    title: '',
    isFulfilled: false,
    creditsAcquired: 0,
    creditsRequired: 180,
    blocks: [
      ...Array.from({ length: semesters }, (_, i) => ({ title: `${i + 1}. semestr`, groups: [] })),
      {
        title: 'Celé studium',
        isWholePlanPool: true,
        groups: [
          {
            name: 'PV',
            statusDescription: '',
            minCount: 1,
            subjects: [
              {
                id: '1',
                code: current.code,
                name: current.name,
                credits: 5,
                type: '',
                isEnrolled: true,
                isFulfilled: false,
                enrollmentCount: 1,
                rawStatusText: '',
              },
              {
                id: '2',
                code: 'EBC-EKM',
                name: 'Ekonometrie 1',
                credits: 6,
                type: '',
                isEnrolled: false,
                isFulfilled: false,
                enrollmentCount: 0,
                rawStatusText: '',
              },
            ],
          },
        ],
      },
    ],
  };
}

describe('computeNeeds', () => {
  it('skips the main plan group of zaměření placeholders and counts the sub-plan one', () => {
    const needs = computeNeeds(plan, arch, [], null);
    expect(needs.map((n) => [n.group.kind, n.unit, n.missing])).toEqual([
      ['required', null, 0],
      ['elective', 'subjects', 1],
      ['elective', 'subjects', 4],
    ]);
  });

  it('a waiting pick counts toward "chybí"', () => {
    const needs = computeNeeds(plan, arch, [pick('EBC-WAF'), pick('EBC-VA1')], null);
    expect(needs[2]?.missing).toBe(2);
  });

  it('whole-plan: covered by a subject the student is enrolled in now, and not due before the last semester', () => {
    const needs = computeNeeds(
      plan,
      arch,
      [],
      studyPlan(6, { code: 'EBC-MAN', name: 'Management' })
    );
    const whole = needs.find((n) => n.group.wholePlan)!;
    expect(whole.coveredByCurrent).toBe('Management');
    expect(whole.dueNow).toBe(false);
    expect(stillMissing(needs).map((n) => n.group.wholePlan)).toEqual([false]);
  });

  it('whole-plan: one current subject does not cover a gap it cannot fill', () => {
    const wide = {
      ...plan,
      groups: plan.groups.map((g) =>
        g.wholePlan ? { ...g, minCount: 2, minCredits: undefined } : g
      ),
    };
    const needs = computeNeeds(
      wide,
      arch,
      [],
      studyPlan(6, { code: 'EBC-MAN', name: 'Management' })
    );
    const whole = needs.find((n) => n.group.wholePlan)!;
    expect(whole.missing).toBe(2);
    expect(whole.coveredByCurrent).toBeNull();
  });

  it('whole-plan is due now in the plan last semester', () => {
    const needs = computeNeeds(
      plan,
      arch,
      [],
      studyPlan(4, { code: 'EBC-MAN', name: 'Management' })
    );
    expect(needs.find((n) => n.group.wholePlan)?.dueNow).toBe(true);
  });
});
