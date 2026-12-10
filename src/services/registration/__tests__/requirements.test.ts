import { describe, expect, it } from 'vitest';
import { computeNeeds, isPlaceholderGroup, stillMissing } from '../requirements';
import type { StudyPlan } from '../../../types/studyPlan';
import { liveArch, liveStudyPlan, registracePlan } from './liveShape';

const whole = (needs: ReturnType<typeof computeNeeds>) => needs.find((n) => n.group.wholePlan)!;

/** The pool group's status replaced, to try IS's other answers. */
function withPoolStatus(status: string): StudyPlan {
  const plan = liveStudyPlan();
  return {
    ...plan,
    blocks: plan.blocks.map((b) =>
      b.isWholePlanPool && b.groups[0]?.minCount === 1
        ? { ...b, groups: [{ ...b.groups[0], statusDescription: status }] }
        : b
    ),
  };
}

describe('computeNeeds', () => {
  it('skips the zaměření placeholder group, which has no subject to tick', () => {
    const needs = computeNeeds(registracePlan, liveArch, [], liveStudyPlan());
    expect(registracePlan.groups.some(isPlaceholderGroup)).toBe(true);
    expect(needs.some((n) => isPlaceholderGroup(n.group))).toBe(false);
  });

  it('whole-plan: IS’s "chybí 1" is filled by a subject the student is enrolled in now', () => {
    const needs = computeNeeds(registracePlan, liveArch, [], liveStudyPlan());
    expect(whole(needs).coveredByCurrent).toBe('EBC-MNG');
    expect(whole(needs).dueNow).toBe(false);
    expect(stillMissing(needs).some((n) => n.group.wholePlan)).toBe(false);
  });

  it('whole-plan: one current subject does not cover a gap IS says is 2', () => {
    const needs = computeNeeds(
      registracePlan,
      liveArch,
      [],
      withPoolStatus('NESPLNĚNA chybí 2 předměty')
    );
    expect(whole(needs).missing).toBe(2);
    expect(whole(needs).coveredByCurrent).toBeNull();
  });

  it('whole-plan is due now in the plan’s last semester', () => {
    const plan = liveStudyPlan();
    const four = { ...plan, blocks: [{ title: '1. semestr', groups: [] }, ...plan.blocks] };
    const needs = computeNeeds(registracePlan, liveArch, [], four as StudyPlan);
    expect(whole(needs).dueNow).toBe(true);
  });
});
