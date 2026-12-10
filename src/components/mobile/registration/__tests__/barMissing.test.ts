import { describe, expect, it } from 'vitest';
import cs from '../../../../i18n/locales/cs.json';
import en from '../../../../i18n/locales/en.json';
import { barMissing } from '../needText';
import type { GroupNeed } from '../../../../services/registration/requirements';

const tOf =
  (l: { registration: Record<string, unknown> }) =>
  (k: string, p: Record<string, string | number> = {}) =>
    String(l.registration[k.replace('registration.', '')] ?? k).replace(/\{(\w+)\}/g, (_, x) =>
      String(p[x])
    );

const need = (over: Partial<GroupNeed>): GroupNeed =>
  ({
    group: { title: '', kind: 'elective', wholePlan: false, subPlan: false, subjects: [] },
    unit: 'subjects',
    missing: 1,
    wholeOrdinal: null,
    ...over,
  }) as GroupNeed;

const elective = need({});
const whole = need({
  group: { title: '', kind: 'elective', wholePlan: true, subPlan: false, subjects: [] } as never,
  wholeOrdinal: 2,
  missing: 2,
});
const credits = need({ unit: 'credits', missing: 6 });

describe('the bottom bar names what is still missing, as IS names the group', () => {
  it('one group: its name with IS’s minimum, and what it lacks', () => {
    const zboi = need({
      group: {
        title: 'Skupina předmětů povinně volitelných (min. 4 př.)',
        kind: 'elective',
      } as never,
    });
    expect(barMissing([zboi], tOf(cs), 'cz')).toBe(
      'Ještě chybí: Povinně volitelné (min. 4 př.) · 1 předmět'
    );
    expect(barMissing([credits], tOf(cs), 'cz')).toBe('Ještě chybí: Povinně volitelné · 6 kr.');
    expect(barMissing([elective], tOf(en), 'en')).toBe(
      'Still missing: Compulsory electives · 1 subject'
    );
  });

  it('more groups: their names only, so the line stays short', () => {
    expect(barMissing([elective, whole], tOf(cs), 'cz')).toBe(
      'Ještě chybí: Povinně volitelné, Pro celé studium · skupina 2'
    );
  });
});
