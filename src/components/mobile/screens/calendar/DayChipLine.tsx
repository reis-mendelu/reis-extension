import type { ChipLabelForm } from './useChipLabelForm';

/**
 * A chip's "Po 21": the day's name and its number, today's in a circle.
 *
 * `form` is how much of the name fits (useChipLabelForm): "Mon", "Mo", or "Mo"
 * a size down. `measure` lays the line out unseen and out of the flow, for
 * the strip to measure each form against its chip.
 */
export function DayChipLine({
  label,
  day,
  isToday,
  todayFilled,
  form,
  measure = false,
}: {
  label: string;
  day: number;
  isToday: boolean;
  todayFilled: boolean;
  form: ChipLabelForm;
  measure?: boolean;
}) {
  return (
    <span
      aria-hidden={measure || undefined}
      data-chip-line={measure ? undefined : ''}
      data-measure={measure ? form : undefined}
      className={`whitespace-nowrap ${form === 'small' ? 'text-xs max-[359px]:text-[10px]' : ''} ${
        measure ? 'pointer-events-none invisible absolute left-0 top-0' : ''
      }`}
    >
      <span
        className={
          isToday
            ? `text-[var(--tone-primary)] ${todayFilled ? 'font-bold' : 'font-semibold'}`
            : undefined
        }
      >
        {form === 'full' ? label : label.slice(0, 2)}
      </span>{' '}
      <span
        data-testid={isToday && !measure ? 'day-chip-today' : undefined}
        className={`inline-flex h-6 items-center justify-center rounded-full tabular-nums max-[359px]:h-5 ${
          !isToday
            ? ''
            : todayFilled
              ? 'min-w-6 bg-primary px-1 font-bold text-primary-content max-[359px]:min-w-5'
              : 'min-w-6 px-1 font-semibold text-[var(--tone-primary)] ring-[1.5px] ring-inset ring-[var(--tone-primary)] max-[359px]:min-w-5'
        }`}
      >
        {day}
      </span>
    </span>
  );
}
