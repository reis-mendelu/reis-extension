import { describe, expect, it } from 'vitest';
import { prereqInProgress, takingNow } from '../prereqInProgress';
import type { StudyPlan } from '../../../types/studyPlan';

const VWA = { code: 'EBC-VWA', name: 'Vývoj webových aplikací' };
const REASON = 'Nesplněné návaznosti: musí být odstudováno Vývoj webových aplikací (EBC-VWA)';

const subject = (code: string, name: string, isEnrolled: boolean, isFulfilled = false) => ({
  id: name,
  code,
  name,
  credits: 5,
  type: 'P',
  isEnrolled,
  isFulfilled,
  enrollmentCount: 1,
  rawStatusText: '',
});

const plan = {
  blocks: [
    {
      title: '3. semestr',
      groups: [
        {
          name: 'Povinné',
          statusDescription: '',
          subjects: [
            subject('EBC-VWA', 'Vývoj webových aplikací', true),
            subject('EBC-MAN', 'Management', true, true),
            subject('EBC-ALG', 'Algoritmizace', false, true),
          ],
        },
      ],
    },
  ],
} as unknown as StudyPlan;

describe('a prerequisite the student is taking now (live send, 9 Dec)', () => {
  it('lists the subjects in progress: enrolled and not yet passed', () => {
    expect(takingNow(plan)).toEqual([VWA]);
    expect(takingNow(null)).toEqual([]);
  });

  it('names the prerequisite when IS reason is about one in progress', () => {
    expect(prereqInProgress([REASON], [VWA])).toBe('Vývoj webových aplikací');
  });

  it('ignores case and spacing in IS text', () => {
    const odd = 'nesplněné  návaznosti: odstudováno vývoj  webových aplikací';
    expect(prereqInProgress([odd], [VWA])).toBe('Vývoj webových aplikací');
  });

  it('is null when the prerequisite is neither passed nor in progress', () => {
    expect(prereqInProgress([REASON], [{ code: 'EBC-MAN', name: 'Management' }])).toBeNull();
  });

  it('is null when another reason stands too, so IS words stay red', () => {
    expect(prereqInProgress([REASON, 'Překročen limit přihlášených.'], [VWA])).toBeNull();
  });

  it('names it when IS gives only the code, and never a code inside a longer one', () => {
    expect(prereqInProgress(['Nesplněné prerekvizity: EBC-VWA.'], [VWA])).toBe(
      'Vývoj webových aplikací'
    );
    expect(prereqInProgress(['Nesplněné prerekvizity: EBC-VWAX.'], [VWA])).toBeNull();
  });

  // IS's reasons are always Czech (registrace.pl is read with lang=cz): match
  // against the Czech plan, show the name in the app's language (greptile, #864).
  it('matches the Czech name and shows the one given for display, by code', () => {
    const reason = 'Nesplněné návaznosti: musí být odstudováno Vývoj webových aplikací';
    const en = [{ code: 'EBC-VWA', name: 'Web Application Development' }];
    expect(prereqInProgress([reason], [VWA], en)).toBe('Web Application Development');
    expect(prereqInProgress([reason], [VWA], [])).toBe('Vývoj webových aplikací');
  });

  it('is null with no reason at all', () => {
    expect(prereqInProgress([], [VWA])).toBeNull();
  });
});
