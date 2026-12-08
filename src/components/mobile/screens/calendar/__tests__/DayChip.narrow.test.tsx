import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DayChip, type DayChipProps } from '../DayChip';

const chip = (locale: string, language: 'cz' | 'en', labelForm?: DayChipProps['labelForm']) =>
  render(
    <DayChip
      date={new Date(2026, 11, 21)}
      locale={locale}
      language={language}
      isSelected={undefined}
      isToday={false}
      hasLessons={false}
      showDot={false}
      labelForm={labelForm}
    />
  );

// The strip measures its labels (useChipLabelForm) and hands each chip a form.
describe('DayChip label form', () => {
  it('says "Mon" in full, "Mo" short, and "Mo" one size down small', () => {
    const { unmount } = chip('en-US', 'en');
    expect(screen.getByText('Mon')).toBeTruthy();
    unmount();
    const short = chip('en-US', 'en', 'short');
    expect(screen.getByText('Mo')).toBeTruthy();
    short.unmount();
    chip('en-US', 'en', 'small');
    const line = screen.getByText('Mo').closest('[data-chip-line]')!;
    expect(line.className).toContain('max-[359px]:text-[10px]');
  });

  it('marks the line the strip measures', () => {
    chip('en-US', 'en');
    expect(screen.getByRole('button').querySelector('[data-chip-line]')).not.toBeNull();
  });

  it('leaves a Czech day, already two letters, as it is', () => {
    chip('cs-CZ', 'cz', 'short');
    expect(screen.getByText('Po')).toBeTruthy();
  });

  it('lets the chip shrink, so the strip never pushes the arrows out', () => {
    chip('en-US', 'en');
    expect(screen.getByRole('button').className).toContain('min-w-0');
  });
});
