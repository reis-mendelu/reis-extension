import type { MouseEvent, ReactNode } from 'react';
import { CHIP_LABEL_FORMS, type ChipLabelForm } from './useChipLabelForm';
import { DayChipLine } from './DayChipLine';
import { getCzechHoliday } from '../../../../utils/holidays';
import { toIso } from '../../../../utils/mobile/weekDays';

export interface DayChipProps {
  date: Date;
  locale: string;
  language: 'cz' | 'en';
  /**
   * The agenda's day, in full ink and `aria-pressed`. Undefined in the week
   * view, which has no selection to draw or announce.
   */
  isSelected: boolean | undefined;
  isToday: boolean;
  hasLessons: boolean;
  /** The lesson/holiday dot. Off in the week view, where the grid says it. */
  showDot: boolean;
  /**
   * Selects the day in Den; in Týden it opens the day's events (RE-009).
   * Absent = a label, with no press: a Týden day without events.
   */
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  /**
   * Týden with event rows: the day's pill or holiday word, inside the chip, so
   * the name, the date and the emoji are one control (WeekDaySlot).
   */
  below?: ReactNode;
  /**
   * Týden only: the word under a holiday ("svátek"). Its column in the grid is
   * washed red and empty, and that alone did not say why — Dominik on the
   * Pixel, 28 Oct 2026. Set on every chip of a Týden week that has a holiday.
   */
  holidayWord?: string;
  /** Týden only: the CSS min-width of the column under this chip. */
  minWidth?: string;
  /**
   * Týden with the event row under it: no slot and no bottom padding, so the
   * row's emoji sit 4–6px under the name (Elijah, 8 Dec 2026).
   */
  tight?: boolean;
  /**
   * "Mon", "Mo", or "Mo" a size down: the strip measures its labels and picks
   * the widest that fits (useChipLabelForm). Czech is two letters in all three.
   */
  labelForm?: ChipLabelForm;
  /** Render the unseen copies the strip measures (English only). */
  measureForms?: boolean;
}

/** One day of the strip — see DayChips for the row around it. */
export function DayChip({
  date,
  locale,
  language,
  isSelected,
  isToday,
  hasLessons,
  showDot,
  onClick,
  holidayWord,
  minWidth,
  tight = false,
  labelForm = 'full',
  measureForms = false,
  below,
}: DayChipProps) {
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date);
  const label = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  // Marked in the row, not only once the day is opened: a student
  // scanning the week should see the day off without tapping into it.
  const holiday = getCzechHoliday(date, language);
  const todayFilled = isToday && isSelected !== false;
  return (
    <button
      type="button"
      aria-current={isToday ? 'date' : undefined}
      // Where a spread on the chip lands in Den (usePinchView's dayIsoAt).
      data-day-iso={toIso(date)}
      aria-pressed={isSelected}
      title={holiday ?? undefined}
      onClick={onClick}
      // Týden: its column's min-width, so the chip stays over its column.
      style={minWidth ? { minWidth } : undefined}
      // aria-disabled, not `disabled`: a swipe that starts on a chip must still
      // reach the strip's pointer handlers, and older WebKit (pre-Safari 17
      // WKWebView, bug 219188) drops pointer events on disabled controls —
      // which would kill the week swipe in Týden, where every chip is inert.
      aria-disabled={onClick ? undefined : true}
      tabIndex={onClick ? undefined : -1}
      // The selection is ink, not colour. It was a lime tonal pill, and on
      // Saturday 3 October the arrow left one on Friday 9 with today in
      // another week: "the 9th of October gets highlighted as the current
      // day even though it's not". Colour now belongs to the today mark
      // alone; the selected day — which the header names as well — is simply
      // the one chip at full strength.
      className={`group relative flex min-w-0 flex-1 flex-col items-center whitespace-nowrap rounded-full ${tight ? 'pb-0 pt-2' : 'py-2'} text-center text-sm transition-colors max-[359px]:text-[11px] ${
        isSelected ? 'font-semibold text-base-content' : 'font-medium text-base-content/70'
      }`}
    >
      {/* Today is marked apart from the selection, the way Google
          Calendar does it: a filled circle on the date and the weekday
          in the same ink, wherever the student has moved to. It is the
          strip's only coloured mark; the selection is weight and ink.
          Ink on the lime fill, not white: white on #79be15 is 2.29:1,
          `primary-content` on it is 6.42:1 in both themes.
          Every number gets the circle's height, so the row keeps its
          height whichever chip carries it; only the circle is widened,
          or every "Čt 1" spreads apart.
          The circle fills only while today is the agenda's day. Filled
          whatever was selected, today looked the same before and after a tap
          on it — "when I go back to Friday, it doesn't change. How do I know
          if I'm on Friday?" With another day picked it is a ring in the same
          ink: still today, plainly not where you are. The week view selects
          nothing (`isSelected` undefined) and keeps the fill. A ring is a
          box-shadow, so the circle keeps its size and the row its height;
          `--tone-primary`, not `primary`, because lime on the light theme is
          under 3:1 for a mark.
          The name and number are one item of a centred column: in a 31px
          seventh of a 320pt phone "Út 8" with today's circle is wider than
          the chip, and a centred line of text overflows to the right only,
          which put the day 2-3px off its column (Elijah, 8 Dec 2026). A flex
          item overflows both ways evenly. */}
      <DayChipLine
        label={label}
        day={date.getDate()}
        isToday={isToday}
        todayFilled={todayFilled}
        form={labelForm}
      />
      {/* What the strip measures to pick the form (useChipLabelForm): the line
          in each form, laid out but unseen and out of the flow. */}
      {measureForms &&
        CHIP_LABEL_FORMS.map((form) => (
          <DayChipLine
            key={form}
            label={label}
            day={date.getDate()}
            isToday={isToday}
            todayFilled={todayFilled}
            form={form}
            measure
          />
        ))}
      {/* One dot, three states: a holiday is red, a day with something
          on it is primary, and an empty day carries nothing — absence
          is the clearest way to say "nothing here", and it is the only
          one that costs no contrast.
          A holiday wins over lessons in the rare case of both: the
          closure is the more surprising fact, and the banner above the
          agenda still names it either way.
          The week view has no dots: the grid below shows the lessons — "the
          bullets below the days are useless in the weekly view" — and in a
          week with a holiday its slot is a line tall on every chip for the
          holiday word. A week without one has no slot: it was an empty gap
          over the hours (Dominik, 10. 12.). */}
      {holidayWord !== undefined ? (
        // Týden, in a week with a holiday: a line of text tall on every chip,
        // so the days of that week stay level.
        // --tone-error, not error: raw red on the light page is under AA.
        // 9px and tight below 360pt, as in WeekDaySlot: "holiday" at
        // 10px is wider than a seventh of a 320pt phone.
        <span
          data-testid="day-chip-holiday-slot"
          className="mx-auto block h-3 text-[10px] font-medium leading-3 text-[var(--tone-error)] max-[359px]:text-[9px] max-[359px]:tracking-tight"
        >
          {holiday ? holidayWord : null}
        </span>
      ) : showDot && holiday ? (
        <span
          data-testid="day-chip-holiday"
          className="mx-auto mt-0.5 block h-1 w-1 rounded-full bg-error"
        />
      ) : showDot && hasLessons ? (
        <span
          data-testid="day-chip-lessons"
          className="mx-auto mt-0.5 block h-1 w-1 rounded-full bg-base-content/40"
        />
      ) : tight && !showDot ? (
        below
      ) : (
        // Keeps every chip the same height, so the row does not jitter
        // as the week changes.
        <span className="mx-auto mt-0.5 block h-1 w-1" />
      )}
      {/* Den: the tag goes under the dot, which still says "lessons". */}
      {tight && showDot && below}
    </button>
  );
}
