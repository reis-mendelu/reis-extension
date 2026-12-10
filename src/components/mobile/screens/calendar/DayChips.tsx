import { useRef, type MouseEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useAppStore } from '../../../../store/useAppStore';
import { useEventStartDays } from '../../../../hooks/useEventStartDays';
import { toIso, toCompact, stepWeek, weekDays } from '../../../../utils/mobile/weekDays';
import { useSwipeSteps } from '../../primitives/useSwipeSteps';
import { DayChip } from './DayChip';
import { useChipLabelForm } from './useChipLabelForm';
import { WEEK_ROW_VARS } from './weekLayout';
import { getCzechHoliday } from '../../../../utils/holidays';
import { WeekDaySlot, WeekEventHint } from './WeekDayEvents';
import { useWeekDayEvents, type WeekDayEvents } from './useWeekDayEvents';

export interface DayChipsProps {
  selectedIso: string;
  onSelect: (iso: string) => void;
  /** Compact IS dates (YYYYMMDD) that have at least one lesson. */
  lessonDates: ReadonlySet<string>;
  /**
   * The week view marks no selection and no dots: Týden is about the week, so
   * the selected day is only the week's anchor, moved by the arrows and the
   * swipe, and the grid below already shows each day's lessons.
   */
  view?: 'day' | 'week';
  /**
   * Týden only: the week's society events (useWeekDayEvents). A day that has
   * some is a control that opens them; every other Týden day is a label
   * (RE-009: a tap on the day no longer switches to Den).
   */
  week?: WeekDayEvents;
  /**
   * Týden only: each chip's `min-width`, the same as its column's below, so a
   * day widened for a clash keeps its chip over it (weekLayout's weekColumnMinWidths).
   */
  columnMinWidths?: Record<string, string>;
}

/**
 * Five weekday chips (Mon–Fri) plus the arrows that move a week at a time —
 * the phone's whole day/week switcher.
 *
 * The week is derived from the SELECTED day (`utils/mobile/weekDays`, which
 * the screen header shares). Moving a week needs no fetch: `syncSchedule`
 * already stores the whole semester, so every week is already local.
 *
 * Two routes to a different week, because the old single route was a 28px
 * chevron ("a small '>' button. It feels a bit unintuitive"): the strip
 * SWIPES, the gesture a row of days invites, and the chevrons stay as the
 * visible affordance that teaches it. They flank the strip: collecting them
 * into one pill on the right was tried and rejected, since on a phone the
 * arrow on the side you are heading towards is the one you reach for.
 */
export function DayChips({
  selectedIso,
  onSelect,
  lessonDates,
  view = 'day',
  week,
  columnMinWidths,
}: DayChipsProps) {
  const { t, language } = useTranslation();
  const locale = language === 'en' ? 'en-US' : 'cs-CZ';
  // The store's clock, as the week grid's now-line reads it: the pulse moves it,
  // so the mark crosses midnight in an app left open.
  const todayIso = toIso(useAppStore((s) => s.now));
  const eventDays = useEventStartDays();
  const days = weekDays(selectedIso, lessonDates, todayIso, eventDays);
  // Den shows the week's tags too, the same ones as Týden (Dominik, 10. 12.:
  // "it fits over the day"), and they replace the strip Den had above the
  // hours, which said the same thing twice. A tap on a tag opens its event and
  // moves to its day at once (Dominik, 10. 12.: tapping Svařák from Monday
  // first only switched the day). A tap elsewhere on a day selects it, and on
  // the selected day, where the whole chip is the bigger target, opens it.
  const denWeek = useWeekDayEvents(days.map(toIso));
  const denClick = (iso: string) => (e: MouseEvent<HTMLButtonElement>) => {
    const onTag = !!(e.target as Element | null)?.closest?.('[data-testid="day-event-chip"]');
    const open = denWeek.openOf(iso);
    if (iso !== selectedIso) onSelect(iso);
    if (open && (onTag || iso === selectedIso)) open();
  };
  // Den's one-time bubble points at the selected day, the one a tap opens.
  const denHint: WeekDayEvents = {
    ...denWeek,
    first: (denWeek.byDay.get(selectedIso)?.length ?? 0) > 0 ? selectedIso : null,
  };
  const shown = view === 'week' ? week : denWeek;
  // A week with events on a shown day: each chip carries its day's tag under
  // its name, 2px down (WeekDaySlot). A week with none has no row of tags at
  // all (Dominik, 10. 12.: no room spent on nothing).
  const tight = !!shown?.any;
  // Týden's line for "svátek" only in a week that has a holiday: in every
  // other week it was an empty gap over the hours (Dominik, 10. 12.).
  const weekHasHoliday = days.some((d) => !!getCzechHoliday(d, 'cz'));

  const elementRef = useRef<HTMLDivElement>(null);
  // English only: "Mon 21" is 37px on a 320pt phone and 45 on a 390, where a
  // week of seven gives a day 31 and 38.
  const labelForm = useChipLabelForm(
    elementRef,
    language === 'en',
    `${language}|${days.map(toIso).join()}`
  );
  /**
   * Written straight to the node, never through state.
   *
   * The sheet drag was reported as "not fluent, when I put my finger on it and
   * then away, it starts bugging", and the cause was an offset held in React
   * state: a render per pointermove, and a transition that a late re-render
   * left easing the very offset the finger was setting. Same rule here.
   */
  const setOffset = (px: number | null) => {
    const strip = elementRef.current;
    if (!strip) return;
    if (px === null) {
      // removeProperty, not `= ''`: `transition` is a shorthand, and blanking a
      // shorthand leaves the old value in place in some implementations, which
      // would pin `transition: none` on the strip for good.
      strip.style.removeProperty('transition');
      strip.style.removeProperty('transform');
      return;
    }
    strip.style.transition = 'none';
    // Damped, not 1:1: the strip is no carousel, so following the finger would
    // promise a filmstrip that is not there. A third reads as "about to turn".
    strip.style.transform = `translateX(${px / 3}px)`;
  };

  const { handlers } = useSwipeSteps({
    elementRef,
    onMove: setOffset,
    onEnd: (steps) => {
      setOffset(null);
      if (steps !== 0) onSelect(stepWeek(selectedIso, steps, lessonDates, todayIso, eventDays));
    },
    onCancel: () => setOffset(null),
  });

  // Was h-9 w-7 — 36x28, under the 44pt touch minimum on both axes. Same
  // place, same look, bigger target and a slightly bigger glyph.
  // Tight, the chips carry their events under the name and are taller than an
  // arrow, which then sits level with the day names rather than mid-chip.
  const arrowClass = `flex h-11 w-8 flex-shrink-0 items-center justify-center rounded-full text-base-content/60 active:bg-base-200 active:text-[var(--tone-primary)] ${
    tight ? '-mt-1 self-start' : ''
  }`;

  return (
    // Positioned: the one-time bubble hangs from it (WeekEventHint).
    <div
      className={`relative flex flex-shrink-0 items-center gap-1 px-2 pt-4 ${
        tight ? 'pb-0.5' : view === 'week' ? 'pb-1' : 'pb-2.5'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(stepWeek(selectedIso, -1, lessonDates, todayIso, eventDays))}
        aria-label={t('mobile.calendar.prevWeek')}
        className={arrowClass}
      >
        <ChevronLeft size={22} />
      </button>
      {/* Below 360px a seven-chip week wrapped onto a second line — "Po 3" and
          "Ne 9" broke between the weekday and the date, doubling the row's
          height and leaving it ragged. The same `max-[359px]` tightening
          BottomNav and SubjectDrawerTabs already use keeps all seven on one
          line; wider phones are untouched. Measured at 320/390/430.

          touch-none on the strip, for the reason MapSheet's handle carries it:
          with the default touch-action the browser claims the gesture as a pan
          partway through and fires pointercancel, and no `preventDefault` after
          that point can get it back. The strip has no scroller inside it, so
          there is nothing here for the declaration to take away. */}
      <div
        ref={elementRef}
        data-testid="day-strip"
        // Where a multi-day tag measures its last day (DayEventChip).
        data-week-row
        {...handlers}
        className={`flex min-w-0 flex-1 touch-none gap-[var(--wk-gap)] transition-transform duration-200 ease-out ${WEEK_ROW_VARS}`}
      >
        {days.map((date) => {
          const iso = toIso(date);
          // Whether the day holds anything, said in the row instead of only in
          // the agenda: "people click on days, just to find out they might be
          // empty". A DOT on the days that have something, rather than dimming
          // the ones that do not: `text-base-content/40` measured 2.51:1 in
          // the light theme, so the empty days became the hardest labels on
          // the screen to read.
          return (
            <DayChip
              key={iso}
              date={date}
              locale={locale}
              language={language === 'en' ? 'en' : 'cz'}
              isSelected={view === 'day' ? iso === selectedIso : undefined}
              isToday={iso === todayIso}
              hasLessons={lessonDates.has(toCompact(iso))}
              showDot={view === 'day'}
              holidayWord={
                view === 'week' && !tight && weekHasHoliday
                  ? t('mobile.calendar.holidayShort')
                  : undefined
              }
              tight={tight}
              below={
                tight ? (
                  <WeekDaySlot iso={iso} slot={shown?.chips.get(iso) ?? { kind: 'none' }} />
                ) : undefined
              }
              labelForm={labelForm}
              measureForms={language === 'en'}
              onClick={view === 'day' ? denClick(iso) : week?.openOf(iso)}
              minWidth={columnMinWidths?.[iso]}
            />
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => onSelect(stepWeek(selectedIso, 1, lessonDates, todayIso, eventDays))}
        aria-label={t('mobile.calendar.nextWeek')}
        className={arrowClass}
      >
        <ChevronRight size={22} />
      </button>
      {view === 'week' && week && <WeekEventHint week={week} />}
      {view === 'day' && <WeekEventHint week={denHint} />}
    </div>
  );
}
