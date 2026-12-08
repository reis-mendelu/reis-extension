import { useLayoutEffect, useState, type RefObject } from 'react';

/**
 * How a day chip names its day: "Mon 21", "Mo 21", or "Mo 21" one size
 * smaller. Only English has a choice; Czech names are two letters already.
 */
export type ChipLabelForm = 'full' | 'short' | 'small';

/** Widest first. */
export const CHIP_LABEL_FORMS: readonly ChipLabelForm[] = ['full', 'short', 'small'];

/**
 * Room a label keeps inside its chip, all told. With the strip's own 2px gap
 * between chips on a 320pt phone, neighbouring labels are then at least 4px
 * apart, twice the Czech week's tightest (Elijah, 8 Dec 2026: "21Tu" read as
 * one word at 2-3px).
 */
export const LABEL_ROOM_PX = 2;

/** Every label fits its chip with the room to spare. */
export function labelsFit(sizes: { line: number; chip: number }[]): boolean {
  return sizes.every((s) => s.line + LABEL_ROOM_PX <= s.chip);
}

/**
 * The widest form whose lines all fit, from each chip's measured copies; the
 * last if none does. Null while a chip has no width yet: it is not laid out,
 * and "fits" or "does not" would both be a guess.
 */
export function fittingForm(
  widthOf: (form: ChipLabelForm) => { line: number; chip: number }[]
): ChipLabelForm | null {
  if (widthOf('full').some((s) => s.chip === 0)) return null;
  return CHIP_LABEL_FORMS.find((form) => labelsFit(widthOf(form))) ?? 'small';
}

/**
 * The widest form whose labels fit every chip of the strip, by their real
 * width: "Mo" only where "Mon" does not fit (Elijah, 8 Dec 2026), never by a
 * fixed breakpoint. One form for the whole strip, so a week is not "Mon" on
 * one day and "Tu" on the next.
 *
 * Each chip carries its line in every form, unseen (DayChip `measureForms`).
 * The first measurement is in a layout effect, which runs after layout and
 * before the browser paints, so the first frame already shows the form that
 * fits ("Mon" is never seen and then replaced by "Mo"). After that a
 * ResizeObserver on the chips and the copies measures again whenever a width
 * changes: the screen's, the week's or the language's.
 */
export function useChipLabelForm(
  stripRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  daysKey: string
): ChipLabelForm {
  const [form, setForm] = useState<ChipLabelForm>('full');

  useLayoutEffect(() => {
    const strip = stripRef.current;
    if (!strip || !enabled) return;
    const chips = Array.from(strip.children) as HTMLElement[];
    const widthOf = (f: ChipLabelForm) =>
      chips.map((chip) => ({
        chip: chip.clientWidth,
        line: chip.querySelector(`[data-measure="${f}"]`)?.getBoundingClientRect().width ?? 0,
      }));
    const measure = () => {
      const fit = fittingForm(widthOf);
      if (fit) setForm(fit);
    };
    // Measuring the DOM before paint and setting state from it is what a
    // layout effect is for (react.dev, useLayoutEffect: "measure layout
    // before the browser repaints the screen"); the alternative is a frame of
    // the wrong label.
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    for (const chip of chips) {
      observer.observe(chip);
      chip.querySelectorAll('[data-measure]').forEach((copy) => observer.observe(copy));
    }
    return () => observer.disconnect();
  }, [stripRef, enabled, daysKey]);

  return enabled ? form : 'full';
}
