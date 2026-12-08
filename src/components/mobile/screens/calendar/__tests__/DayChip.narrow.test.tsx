import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DayChip } from '../DayChip';

const chip = (locale: string, language: 'cz' | 'en') =>
  render(
    <DayChip
      date={new Date(2026, 11, 21)}
      locale={locale}
      language={language}
      isSelected={undefined}
      isToday={false}
      hasLessons={false}
      showDot={false}
    />
  );

// A seventh of a 320pt phone is 31px. "Mon 21" at 11px is about 37, and seven
// of them pushed the right arrow off the screen (Týden in English, 8 Dec 2026).
describe('DayChip in a narrow column', () => {
  it('names an English day in two letters under 46px, in three from there', () => {
    chip('en-US', 'en');
    const full = screen.getByText('Mon');
    const short = screen.getByText('Mo');
    expect(full.className).toContain('@[46px]:inline');
    expect(full.className).toMatch(/(^| )hidden( |$)/);
    expect(short.className).toContain('@[46px]:hidden');
    expect(screen.getByRole('button').className).toContain('@container');
  });

  it('leaves a Czech day, already two letters, as it is', () => {
    chip('cs-CZ', 'cz');
    expect(screen.getByText('Po').className).not.toContain('hidden');
  });

  it('lets the chip shrink, so the strip never pushes the arrows out', () => {
    chip('en-US', 'en');
    expect(screen.getByRole('button').className).toContain('min-w-0');
    // The strip around the chips carries min-w-0 too (DayChips): otherwise its
    // minimum is the labels' sum, and at 390pt in English it pushed the arrow
    // out.
  });
});
