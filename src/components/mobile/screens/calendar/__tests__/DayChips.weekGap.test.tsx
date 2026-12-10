import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DayChips } from '../DayChips';
import { useAppStore } from '../../../../../store/useAppStore';

/**
 * Týden kept a line under every day for the word "svátek" in every week, so
 * a week with no holiday and no events had an empty gap between the days and
 * the hours (Dominik, 10. 12.: "unnecessary large gap"). The line is there
 * only in a week that has a holiday.
 */
describe('DayChips in Týden: the holiday line', () => {
  beforeEach(() => useAppStore.setState({ language: 'cz', mapEvents: [] } as never));
  const week = (iso: string) =>
    render(<DayChips selectedIso={iso} onSelect={() => {}} lessonDates={new Set()} view="week" />);

  it('a week without a holiday has no empty line under the days', () => {
    week('2026-12-15');
    expect(screen.queryAllByTestId('day-chip-holiday-slot')).toHaveLength(0);
    expect(screen.queryByText('svátek')).toBeNull();
  });

  it('a week with one keeps the line on every day, the word under the holiday', () => {
    week('2026-09-29'); // Mon 28 Sep is a holiday.
    expect(screen.getAllByTestId('day-chip-holiday-slot')).toHaveLength(5);
    expect(screen.getAllByText('svátek')).toHaveLength(1);
  });
});
