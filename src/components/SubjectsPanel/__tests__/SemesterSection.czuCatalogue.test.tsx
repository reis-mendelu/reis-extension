import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { StudyPlan, SubjectStatus } from '@/types/studyPlan';
import { SemesterSection } from '../SemesterSection';

vi.mock('../SubjectRow', () => ({
  SubjectRow: ({ subject }: { subject: SubjectStatus }) => (
    <div data-testid="row">{subject.code}</div>
  ),
}));

// The anonymised ČZU replay (real IS markup): semester 3 lists the whole
// language catalogue under a group the student has already fulfilled.
const plan = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../../../scripts/lib/__tests__/__golden__/replay.czu.json'),
    'utf-8'
  )
).data.studyPlan.cz as StudyPlan;

describe('SemesterSection: a ČZU catalogue under a fulfilled group', () => {
  it('counts what the student has and folds the rest', async () => {
    render(
      <SemesterSection
        block={plan.blocks[2]!}
        open
        onToggle={() => {}}
        onOpenSubject={() => {}}
        onSearchSubject={() => {}}
      />
    );
    // Was 2/46: every language the faculty offers counted as one to do.
    expect(screen.getByText('2/8')).toBeTruthy();
    expect(screen.getAllByTestId('row')).toHaveLength(8);
    await userEvent.click(screen.getByRole('button', { name: /\(38\)/ }));
    expect(screen.getAllByTestId('row')).toHaveLength(8 + 30);
  });

  // A fulfilled MENDELU zaměření group: its untaken placeholders (EBC-ZB…) and
  // the subjects of zaměření the student did not pick were hidden as rows, and
  // must not come back inside the fold.
  it('folds only what the rows would show', async () => {
    const row = (code: string, taken: boolean): SubjectStatus => ({
      id: code,
      code,
      name: code,
      credits: 5,
      type: 'zk',
      isEnrolled: false,
      isFulfilled: taken,
      enrollmentCount: taken ? 1 : 0,
      rawStatusText: taken ? 'SPLNĚNO' : 'NEZAPSÁNO',
    });
    render(
      <SemesterSection
        block={{
          title: '5. semestr',
          groups: [
            {
              name: 'Skupina předmětů povinně volitelných (min. 1 př.)',
              statusDescription: 'SPLNĚNA',
              minCount: 1,
              subjects: [
                row('EBC-A', true),
                row('EBC-ZBX', false),
                row('EBC-UNPICKED', false),
                row('EBC-FREE', false),
              ],
            },
          ],
        }}
        open
        subjectToZameranis={new Map([['EBC-UNPICKED', ['Jiné zaměření']]])}
        pickedZameranis={new Set(['Moje zaměření'])}
        onToggle={() => {}}
        onOpenSubject={() => {}}
        onSearchSubject={() => {}}
      />
    );
    await userEvent.click(screen.getByRole('button', { name: /\(1\)/ }));
    expect(screen.getAllByTestId('row').map((r) => r.textContent)).toEqual(['EBC-A', 'EBC-FREE']);
  });

  it('draws no fold when every folded row would be hidden', () => {
    const placeholder: SubjectStatus = {
      id: 'z',
      code: 'EBC-ZBY',
      name: 'zaměření: Y',
      credits: 0,
      type: '',
      isEnrolled: false,
      isFulfilled: false,
      enrollmentCount: 0,
      rawStatusText: '',
    };
    render(
      <SemesterSection
        block={{
          title: '5. semestr',
          groups: [
            {
              name: 'Skupina předmětů povinně volitelných (min. 1 př.)',
              statusDescription: 'SPLNĚNA',
              subjects: [{ ...placeholder, code: 'EBC-B', isFulfilled: true }, placeholder],
            },
          ],
        }}
        open
        onToggle={() => {}}
        onOpenSubject={() => {}}
        onSearchSubject={() => {}}
      />
    );
    expect(screen.queryByRole('button', { name: /\(\d+\)/ })).toBeNull();
  });
});
