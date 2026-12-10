import { describe, expect, it } from 'vitest';
import { computeNeeds, stillMissing } from '../requirements';
import { liveArch, liveStudyPlan, registracePlan } from './liveShape';

const zboi = (needs: ReturnType<typeof computeNeeds>) =>
  needs.find((n) => n.group.title.includes('min. 4 př.'))!;

describe('what is still missing is IS’s own number (Dominik 2026-12-10, bug 5)', () => {
  it('EXA-UP01 and EXA-UP02 passed, WAF and WGD in IS: nothing is missing', () => {
    // IS: "min. 4 př. - NESPLNĚNA chybí 2 předměty" (UP01, UP02 passed);
    // WAF and WGD are registered for the semester, so the group is filled.
    const needs = computeNeeds(registracePlan, liveArch, [], liveStudyPlan());
    expect(zboi(needs).missing).toBe(0);
    expect(stillMissing(needs)).toEqual([]);
  });

  it('only EXA-UP01 passed: one is still missing, not two', () => {
    const needs = computeNeeds(
      registracePlan,
      liveArch,
      [],
      liveStudyPlan('NESPLNĚNA chybí 3 předměty')
    );
    expect(zboi(needs).missing).toBe(1);
  });

  it('a waiting pick counts toward IS’s number', () => {
    const plan = liveStudyPlan('NESPLNĚNA chybí 3 předměty');
    const va1 = registracePlan.groups.flatMap((g) => g.subjects).find((s) => s.code === 'EBC-VA1')!;
    const needs = computeNeeds(registracePlan, liveArch, [va1], plan);
    expect(zboi(needs).missing).toBe(0);
  });

  it('IS says SPLNĚNA: nothing missing whatever reIS would count', () => {
    const needs = computeNeeds(registracePlan, [], [], liveStudyPlan('SPLNĚNA'));
    expect(zboi(needs).missing).toBe(0);
  });

  it('the compulsory group: IS’s "chybí 2" minus the two IS already put in the arch', () => {
    const needs = computeNeeds(registracePlan, liveArch, [], liveStudyPlan());
    const required = needs.find((n) => n.group.kind === 'required')!;
    expect(required.missing).toBe(0);
  });
});

describe('where IS gives no number, reIS says nothing', () => {
  it('no Studijní plán: no group is missing anything, and none is claimed met', () => {
    const needs = computeNeeds(registracePlan, [], [], null);
    expect(stillMissing(needs)).toEqual([]);
    expect(needs.every((n) => !n.known && n.tone === null)).toBe(true);
  });

  it('a status line reIS cannot read: no number for that group', () => {
    const needs = computeNeeds(registracePlan, [], [], liveStudyPlan('plní se'));
    expect(zboi(needs)).toMatchObject({ known: false, missing: 0, tone: null });
  });
});
