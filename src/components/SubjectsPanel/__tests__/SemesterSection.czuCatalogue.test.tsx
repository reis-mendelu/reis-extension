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
});
