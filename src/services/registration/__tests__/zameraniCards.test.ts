import { describe, expect, it } from 'vitest';
import type { RegSubject } from '../../../api/registration/types';
import type { StudyPlan } from '../../../types/studyPlan';
import { remainingOf, zameraniCards } from '../zameraniCards';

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
  offered: [sub('WGD'), sub('WAF'), sub('PIS'), sub('EKON', 6)],
  arch: new Set<string>(),
  picks: new Set<string>(),
  chosen: new Set<string>(),
  studyPlan,
  semester: 4,
};
const rp = 'rizeni podniku';
const mob = 'zahranicni mobilita';

describe('zaměření cards (rules 3 and 6; select-only since 2026-12-10)', () => {
  it('lists only the subjects offered this semester, later ones on one line', () => {
    const [w] = zameraniCards(base);
    expect(w!.rows.map((r) => r.subject.code)).toEqual(['WGD', 'WAF']);
    expect(w!.later).toEqual({ semesters: [5, 6], names: ['WAB', 'EA'] });
    expect(w!.credits).toBe(10);
  });

  it('a passed subject shows as passed and is not offered again', () => {
    const card = zameraniCards({ ...base, chosen: new Set([rp]), picks: new Set(['PIS']) })[1]!;
    expect(card.rows.map((x) => x.state)).toEqual(['passed', 'picked']);
    expect(remainingOf(card)).toEqual([]);
  });

  it('"Přidat zbývající" offers only the subjects not in IS, passed or waiting', () => {
    const card = zameraniCards({ ...base, arch: new Set(['WAF']) })[0]!;
    expect(remainingOf(card).map((s) => s.code)).toEqual(['WGD']);
  });

  it('Zahraniční mobilita has nothing to register (rule 6)', () => {
    const m = zameraniCards({ ...base, chosen: new Set([mob]) })[2]!;
    expect(m.mobility).toBe(true);
    expect(m.chosen).toBe(true);
    expect(m.rows).toEqual([]);
  });
});
