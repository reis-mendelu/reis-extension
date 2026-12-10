import { describe, expect, it } from 'vitest';
import type { RegSubject } from '../../../api/registration/types';
import type { StudyPlan } from '../../../types/studyPlan';
import { toAddOnChoose, toRemoveOnUnchoose, withZamerani, zameraniCards } from '../zameraniCards';

const sub = (code: string, credits = 5): RegSubject => ({
  subjectId: code,
  addValue: `${code}:5`,
  code,
  name: code,
  faculty: 'PEF',
  credits,
});

const status = (code: string, isFulfilled = false) => ({
  id: code,
  code,
  name: code,
  credits: 5,
  type: '',
  isEnrolled: false,
  isFulfilled,
  enrollmentCount: 0,
  rawStatusText: '',
});

const studyPlan = {
  blocks: [
    {
      title: '3. semestr ZS',
      groups: [{ name: '', statusDescription: '', subjects: [status('EKON', true)] }],
    },
    {
      title: '4. semestr LS',
      groups: [
        {
          name: '',
          statusDescription: '',
          subjects: [status('WGD'), status('WAF'), status('PIS')],
        },
      ],
    },
    {
      title: '5. semestr',
      groups: [{ name: '', statusDescription: '', subjects: [status('WAB'), status('MAR')] }],
    },
    {
      title: '6. semestr',
      groups: [{ name: '', statusDescription: '', subjects: [status('EA')] }],
    },
  ],
} as unknown as StudyPlan;

const zameranis = [
  {
    name: 'Vývoj webových aplikací',
    subjects: ['WGD', 'WAF', 'WAB', 'EA'].map((c) => ({ code: c, name: c })),
  },
  { name: 'Řízení podniku', subjects: ['EKON', 'PIS', 'MAR'].map((c) => ({ code: c, name: c })) },
  {
    name: 'Zahraniční mobilita',
    subjects: ['EXA-UP01', 'EXA-UP02'].map((c) => ({ code: c, name: c })),
  },
];

const base = {
  zameranis,
  minimum: 2,
  offered: [sub('WGD'), sub('WAF'), sub('PIS'), sub('EKON', 6)],
  arch: new Set<string>(),
  picks: new Set<string>(),
  chosen: new Set<string>(),
  studyPlan,
  semester: 4,
};
const web = 'vyvoj webovych aplikaci';
const rp = 'rizeni podniku';
const mob = 'zahranicni mobilita';

describe('zaměření cards (rules 3, 4, 6, 2026-12-10)', () => {
  it('lists only the subjects offered this semester, later ones on one line', () => {
    const [w] = zameraniCards(base).cards;
    expect(w!.rows.map((r) => r.subject.code)).toEqual(['WGD', 'WAF']);
    expect(w!.later).toEqual({ semesters: [5, 6], names: ['WAB', 'EA'] });
    expect(w!.credits).toBe(10);
  });

  it('a passed subject shows as passed and counts toward the card', () => {
    const r = zameraniCards({ ...base, chosen: new Set([rp]), picks: new Set(['PIS']) });
    const card = r.cards[1]!;
    expect(card.rows.map((x) => x.state)).toEqual(['passed', 'picked']);
    expect(card.complete).toBe(true);
    expect(
      toAddOnChoose({
        ...card,
        rows: card.rows.map((x) => ({ ...x, state: x.state === 'picked' ? 'none' : x.state })),
      }).map((s) => s.code)
    ).toEqual(['PIS']);
  });

  it('tapping a card adds only its missing subjects', () => {
    const card = zameraniCards({ ...base, arch: new Set(['WAF']) }).cards[0]!;
    expect(toAddOnChoose(card).map((s) => s.code)).toEqual(['WGD']);
  });

  it('unticking one subject: the card no longer counts (2/2 → 1/2)', () => {
    const both = zameraniCards({
      ...base,
      chosen: new Set([web, rp]),
      picks: new Set(['WGD', 'WAF', 'PIS']),
    });
    expect(both.counted).toHaveLength(2);
    expect(both.missing).toBe(0);
    const one = zameraniCards({
      ...base,
      chosen: new Set([web, rp]),
      picks: new Set(['WGD', 'PIS']),
    });
    expect(one.counted.map((c) => c.key)).toEqual([rp]);
    expect(one.missing).toBe(1);
    expect(one.cards[0]!.complete).toBe(false);
  });

  it('Zahraniční mobilita fills one slot with nothing to register (rule 6)', () => {
    const r = zameraniCards({ ...base, chosen: new Set([mob]) });
    const m = r.cards[2]!;
    expect(m.mobility).toBe(true);
    expect(m.rows).toEqual([]);
    expect(r.counted.map((c) => c.key)).toEqual([mob]);
    expect(r.missing).toBe(1);
  });

  it('deselecting removes its waiting picks, not what is in IS or held by another card', () => {
    const r = zameraniCards({
      ...base,
      chosen: new Set([web]),
      picks: new Set(['WGD']),
      arch: new Set(['WAF']),
    });
    expect(toRemoveOnUnchoose(r.cards[0]!, r.cards)).toEqual(['WGD']);
  });
});

describe('the zaměření group is counted in zaměření', () => {
  const need = {
    index: 1,
    unit: 'subjects',
    min: 4,
    have: 4,
    missing: 0,
    tone: 'ok',
    coveredByCurrent: null,
  };
  it('mobility plus one full zaměření: nothing missing although IS’s 4 subjects are not all there', () => {
    const r = zameraniCards({
      ...base,
      chosen: new Set([mob, web]),
      picks: new Set(['WGD', 'WAF']),
    });
    const [n] = withZamerani([{ ...need, have: 2, missing: 2, tone: 'short' }], 1, r);
    expect(n).toMatchObject({ unit: 'zamerani', min: 2, have: 2, missing: 0, tone: 'ok' });
  });
  it('one zaměření short', () => {
    const r = zameraniCards({ ...base, chosen: new Set([web]), picks: new Set(['WGD', 'WAF']) });
    expect(withZamerani([need], 1, r)[0]).toMatchObject({ missing: 1, tone: 'short' });
  });
  it('other groups untouched', () => {
    const r = zameraniCards(base);
    expect(withZamerani([need], 2, r)[0]).toBe(need);
  });
});
