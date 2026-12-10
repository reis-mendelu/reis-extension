import { describe, expect, it } from 'vitest';
import { choosePath } from '../choosePath';
import type { GroupNeed } from '../requirements';
import type { ArchRow, RegSubject } from '../../../api/registration/types';

const subj = (code: string, faculty = 'PEF'): RegSubject => ({
  subjectId: code,
  addValue: code,
  code,
  name: code,
  faculty,
  credits: 5,
});
const arch = (code: string, required = false, faculty = 'PEF'): ArchRow =>
  ({ code, name: code, faculty, required, credits: 5 }) as ArchRow;

const need = (index: number, over: Partial<GroupNeed>, subjects: RegSubject[]): GroupNeed =>
  ({
    index,
    group: { title: '', kind: 'elective', wholePlan: false, subPlan: false, subjects },
    unit: 'subjects',
    min: 1,
    have: 0,
    missing: 1,
    dueNow: true,
    tone: 'short',
    coveredByCurrent: null,
    ...over,
  }) as GroupNeed;

const required = need(
  0,
  {
    group: { kind: 'required', subjects: [subj('FJP')] } as never,
    min: null,
    missing: 0,
    tone: 'met',
  },
  [subj('FJP')]
);
const zam = need(1, { min: 4, have: 3, missing: 1 }, [subj('WAF'), subj('WGD')]);
const whole = need(
  2,
  {
    group: { kind: 'elective', wholePlan: true, subjects: [] } as never,
    coveredByCurrent: 'MNG',
    tone: 'later',
  },
  []
);

describe('the Výběr path (mockup P1a)', () => {
  const items = choosePath({
    needs: [required, zam, whole],
    arch: [arch('FJP', true), arch('LEZ', false, 'CSA'), arch('AOS')],
    picks: [subj('WAF'), subj('XYZ', 'ZF')],
    sportCodes: new Set(['LEZ']),
  });

  it('one card per group, then Sport and Navíc', () => {
    expect(items.map((i) => i.kind)).toEqual(['group', 'group', 'group', 'sport', 'extra']);
  });

  it('a met group is a check, a short one a ring with have/min, a covered one a check', () => {
    const unknown = choosePath({
      needs: [{ ...required, known: false, tone: null }],
      arch: [],
      picks: [],
      sportCodes: new Set(),
    });
    // IS gave no number: never a check.
    expect(unknown[0]!.node).toEqual({ type: 'plus' });
    expect(items[0]!.node).toEqual({ type: 'done' });
    expect(items[1]!.node).toEqual({ type: 'ring', have: 3, min: 4 });
    expect(items[2]!.node).toEqual({ type: 'done' });
  });

  it('"teď" marks the first group still missing something', () => {
    expect(items.map((i) => i.now)).toEqual([false, true, false, false, false]);
  });

  it('rows: what IS has (✓) and what waits (clock), in the group they belong to', () => {
    expect(items[0]!.rows).toEqual([{ code: 'FJP', name: 'FJP', state: 'inIs', credits: 5 }]);
    expect(items[1]!.rows).toEqual([{ code: 'WAF', name: 'WAF', state: 'waiting', credits: 5 }]);
    expect(items[3]!.rows.map((r) => r.code)).toEqual(['LEZ']);
  });

  it('Navíc holds what belongs to no group and is no sport', () => {
    expect(items[4]!.rows.map((r) => [r.code, r.state])).toEqual([
      ['AOS', 'inIs'],
      ['XYZ', 'waiting'],
    ]);
    expect(items[4]!.node).toEqual({ type: 'plus' });
  });
});
