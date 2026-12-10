import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/hooks/useTranslation', () => ({
  useTranslation: () => ({ t: (k: string) => k, language: 'cs' }),
}));
vi.mock('@/hooks/ui/useCourseName', () => ({ useCourseName: (_c: string, n: string) => n }));
vi.mock('@/hooks/useTimeline', () => ({ useTimeline: () => null }));
vi.mock('@/hooks/data/useSpeculativeHover', () => ({
  useSpeculativeHover: () => ({ onMouseEnter: () => {}, onMouseLeave: () => {} }),
}));

import { SubjectRow } from '../SubjectRow';
import type { SubjectStatus } from '@/types/studyPlan';

/** A subject enrolled once, not passed and not enrolled now: IS says NESPLNĚNO. */
const failed = (over: Partial<SubjectStatus> = {}): SubjectStatus => ({
  id: '162527',
  code: 'EBC-AOS',
  name: 'Architektura operačních systémů',
  credits: 6,
  type: 'zk',
  isEnrolled: false,
  isFulfilled: false,
  enrollmentCount: 1,
  rawStatusText: 'NESPLNĚNO',
  ...over,
});

const tokens = (el: Element) => el.className.split(/\s+/);
/** Visible below 768 px: no bare `hidden` (a `md:hidden` is visible there). */
const visibleOnPhone = (el: Element) => !tokens(el).includes('hidden');

const row = (subject: SubjectStatus, compact = false) =>
  render(
    <SubjectRow
      subject={subject}
      compact={compact}
      onOpenSubject={() => {}}
      onSearchSubject={() => {}}
    />
  );

/**
 * The study plan's status badge was `hidden md:inline-flex`, and a past
 * semester's row (compact) had no word at all, only a red cross. So below
 * 768 px, which is every phone and the narrow extension, IS's NESPLNĚNO was
 * nowhere. Its own words now sit under the name at that width.
 */
describe("SubjectRow: IS's status at phone width", () => {
  it('a full row shows NESPLNĚNO below md', () => {
    row(failed());
    const shown = screen.getAllByText('NESPLNĚNO').filter(visibleOnPhone);
    expect(shown).toHaveLength(1);
  });

  it('a past semester (compact) row shows it too', () => {
    row(failed(), true);
    expect(screen.getAllByText('NESPLNĚNO').filter(visibleOnPhone)).toHaveLength(1);
  });

  it('a subject never enrolled keeps its row as it was below md', () => {
    row(failed({ enrollmentCount: 0, rawStatusText: 'NEZAPSÁNO' }));
    expect(screen.queryAllByText('NEZAPSÁNO').filter(visibleOnPhone)).toHaveLength(0);
  });

  it('a passed or enrolled subject gets no line', () => {
    row(failed({ isFulfilled: true, rawStatusText: 'SPLNĚNO' }), true);
    expect(screen.queryByText('SPLNĚNO')).toBeNull();
  });
});
