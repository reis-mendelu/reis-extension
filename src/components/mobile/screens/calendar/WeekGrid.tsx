import { useRef } from 'react';
import type { BlockLesson } from '../../../../types/calendarTypes';
import { useAppStore } from '../../../../store/useAppStore';
import { useEventStartDays } from '../../../../hooks/useEventStartDays';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useWideViewport } from '../../../../hooks/ui/useWideViewport';
import { getCzechHoliday } from '../../../../utils/holidays';
import { toIso, toCompact, stepWeek, weekDays } from '../../../../utils/mobile/weekDays';
import { useSwipeSteps } from '../../primitives/useSwipeSteps';
import { useOpenWeekLesson } from './useOpenWeekLesson';
import { useElementHeight } from './useElementHeight';
import { WeekDayColumn } from './WeekDayColumn';
import { weekHalloweenSpots, halloweenDays } from './weekHalloween';
import { useIsHalloween } from '../../../../hooks/ui/useHalloween';
import { SprawlingWeb } from '../../../halloween/HalloweenArt';
import { weekHourRange, nowOffset, WEEK_ROW_VARS } from './weekLayout';
import { CALENDAR_BOTTOM_PAD } from './calendarBottomPad';
import { LessonTapHint } from '../../../hints/LessonTapHint';

export interface WeekGridProps {
  /** Visible lessons and the student's own events, the same set the agenda reads. */
  lessons: BlockLesson[];
  selectedIso: string;
  lessonDates: ReadonlySet<string>;
  onSelectDay: (iso: string) => void;
  /**
   * Each day's `min-width` (weekColumnMinWidths): a day with a clash widens so its
   * lessons stay readable side by side. The day chips above get the same.
   */
  columnMinWidths: Record<string, string>;
  /** The one-time lesson bubble's block, when it shows (useLessonTapHint). */
  lessonHint?: { anchorKeys: readonly string[]; dismiss: () => void };
}

/**
 * The whole week at a glance: an hour gutter and a column per day the strip
 * above shows (`weekDays` — so a student taught on Saturdays gets a Saturday
 * column, and nobody else does).
 *
 * The columns line up under the day chips because the row repeats DayChips'
 * box model exactly — `px-2`, a `w-8` slot each side for the arrows, `gap-1`
 * around and the strip's own `gap-1.5` between days. The left slot holds the
 * hour labels; the right one stays empty so the columns do not drift.
 *
 * It never scrolls: a screen must fit (`#root` clips), so the hours are fitted
 * to the week (`weekHourRange`) and stretched to the height there is. The
 * bottom padding clears the tab bar.
 *
 * It swipes a WEEK at a time, like the strip, with the same hook and the same
 * damped offset. `touch-none` is safe here for the reason it is on the strip:
 * nothing inside scrolls.
 */
export function WeekGrid({
  lessons,
  selectedIso,
  lessonDates,
  onSelectDay,
  columnMinWidths,
  lessonHint,
}: WeekGridProps) {
  const { language } = useTranslation();
  const now = useAppStore((s) => s.now);
  const wide = useWideViewport();
  const bottomPad = CALENDAR_BOTTOM_PAD;
  const openLesson = useOpenWeekLesson();
  const swipeRef = useRef<HTMLDivElement>(null);
  const columnsRef = useRef<HTMLDivElement>(null);
  const gridPx = useElementHeight(columnsRef);

  const todayIso = toIso(now);
  const eventDays = useEventStartDays();
  const days = weekDays(selectedIso, lessonDates, todayIso, eventDays).map(toIso);
  const weekLessons = lessons.filter((l) => days.some((d) => toCompact(d) === l.date));
  const range = weekHourRange(weekLessons);
  const span = range.end - range.start;
  const hours = Array.from({ length: span + 1 }, (_, i) => range.start + i);
  // Halloween week: decorations only in space no lesson uses (weekHalloween).
  const halloween = useIsHalloween();
  // Pixels as well as minutes: a short grid can leave a gap too small for the
  // drawing. Until the grid is measured (0px) only the minutes decide.
  const spots = weekHalloweenSpots(
    halloweenDays(days, weekLessons),
    range,
    todayIso,
    gridPx > 0 ? gridPx / (span * 60) : Infinity
  );
  // The thread ends ~40px above the first lesson, whatever the screen height.
  const spiderThread = Math.max(
    20,
    Math.min(110, (spots.spiderFreeMin / (span * 60)) * gridPx - 40)
  );

  // Written straight to the node, never through state — DayChips documents why.
  const setOffset = (px: number | null) => {
    const el = swipeRef.current;
    if (!el) return;
    if (px === null) {
      el.style.removeProperty('transition');
      el.style.removeProperty('transform');
      return;
    }
    el.style.transition = 'none';
    el.style.transform = `translateX(${px / 3}px)`;
  };
  const { handlers } = useSwipeSteps({
    elementRef: swipeRef,
    onMove: setOffset,
    onEnd: (steps) => {
      setOffset(null);
      if (steps !== 0) onSelectDay(stepWeek(selectedIso, steps, lessonDates, todayIso, eventDays));
    },
    onCancel: () => setOffset(null),
  });

  return (
    <div
      ref={swipeRef}
      data-testid="week-grid"
      {...handlers}
      className={`relative flex min-h-0 flex-1 touch-none gap-1 px-2 ${bottomPad} pt-2 transition-transform duration-200 ease-out`}
    >
      {/* First in the DOM, so the hours, the lines and every block paint over
          it: it spreads behind the grid, never on a lesson. */}
      {halloween && (
        <span
          data-testid="week-halloween-web"
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 text-base-content/15"
        >
          <SprawlingWeb className="h-48 w-56" />
        </span>
      )}
      <div className="relative w-8 flex-shrink-0">
        {hours.slice(0, -1).map((h, i) => (
          <span
            key={h}
            style={{ top: `${(i / span) * 100}%` }}
            className="absolute right-1.5 -translate-y-1/2 text-[10px] font-medium tabular-nums text-base-content/60"
          >
            {h}
          </span>
        ))}
      </div>
      <div ref={columnsRef} className={`relative flex flex-1 gap-[var(--wk-gap)] ${WEEK_ROW_VARS}`}>
        {hours.map((h, i) => (
          <div
            key={h}
            style={{ top: `${(i / span) * 100}%` }}
            className="absolute inset-x-0 border-t border-base-content/10"
          />
        ))}
        {days.map((iso, index) => (
          <WeekDayColumn
            key={iso}
            iso={iso}
            index={index}
            lessons={weekLessons.filter((l) => l.date === toCompact(iso))}
            range={range}
            minWidth={columnMinWidths[iso] ?? '0px'}
            holiday={getCzechHoliday(new Date(`${iso}T00:00:00`), language === 'en' ? 'en' : 'cz')}
            isToday={iso === todayIso}
            nowAt={nowOffset(now, iso, range)}
            wide={wide}
            gridPx={gridPx}
            onOpen={openLesson}
            halloween={halloween ? { spots, spiderThread } : null}
          />
        ))}
        {lessonHint && lessonHint.anchorKeys.length > 0 && (
          <LessonTapHint
            anchorKeys={lessonHint.anchorKeys}
            pointer="tap"
            onDismiss={lessonHint.dismiss}
          />
        )}
      </div>
      <div className="w-8 flex-shrink-0" />
    </div>
  );
}
