import { describe, it, expect } from 'vitest';
import { labelsFit, fittingForm, LABEL_ROOM_PX } from '../useChipLabelForm';

// Elijah, 8 Dec 2026: "Mo" only where "Mon" really does not fit, judged by the
// text's real width; and the days clearly apart, at least as in Czech.
describe('chip label form', () => {
  it('keeps the full name while every label fits its chip with room to spare', () => {
    expect(
      labelsFit([
        { line: 32, chip: 57 },
        { line: 36, chip: 57 },
      ])
    ).toBe(true);
  });

  it('steps down when one label takes its chip to the edge', () => {
    // "Mon 21" 45px in a 38px seventh of a 390pt phone.
    expect(labelsFit([{ line: 45, chip: 38 }])).toBe(false);
    // Touching the edge is not apart: the room is kept on both sides.
    expect(labelsFit([{ line: 31 - LABEL_ROOM_PX + 1, chip: 31 }])).toBe(false);
    expect(labelsFit([{ line: 31 - LABEL_ROOM_PX, chip: 31 }])).toBe(true);
  });

  it('picks the widest form that fits, and the smallest when none does', () => {
    // A day whose label is 45 / 38 / 33px in its three forms, beside a day
    // whose every form fits ("Fri 11"): the strip takes the form that fits
    // EVERY chip, so the first day decides (cubic on #851).
    const at = (chip: number) => (form: 'full' | 'short' | 'small') => [
      { line: { full: 45, short: 38, small: 33 }[form], chip },
      { line: { full: 30, short: 26, small: 22 }[form], chip },
    ];
    expect(fittingForm(at(57))).toBe('full');
    expect(fittingForm(at(40))).toBe('short');
    expect(fittingForm(at(38))).toBe('small');
    expect(fittingForm(at(31))).toBe('small');
  });

  // Review of v2: a chip of 0px is not laid out, so it neither fits nor not.
  it('decides nothing while a chip has no width yet', () => {
    expect(labelsFit([{ line: 40, chip: 0 }])).toBe(false);
    expect(fittingForm(() => [{ line: 40, chip: 0 }])).toBeNull();
  });
});
