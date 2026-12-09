import { useEffect, useRef, type RefObject } from 'react';
import type { BlockLesson } from '../../../../types/calendarTypes';
import type { NowNext } from '../../../../utils/mobile/nowNext';
import { useWideViewport } from '../../../../hooks/ui/useWideViewport';
import { useAppStore } from '../../../../store/useAppStore';
import { useEventStartDays } from '../../../../hooks/useEventStartDays';
import { trackFeatureSignal } from '../../../../api/featureUsage';
import { PullRefreshIndicator } from '../../primitives/PullRefreshIndicator';
import { NowNextCard } from './NowNextCard';
import { WeekNowStrip } from './WeekNowStrip';
import { DayChips } from './DayChips';
import { WeekGrid } from './WeekGrid';
import { useWeekDayEvents } from './useWeekDayEvents';
import { hintLessons } from '../../../hints/hintLesson';
import { useLessonTapHint } from '../../../hints/useLessonTapHint';
import { weekColumnMinWidths } from './weekLayout';
import { toCompact, toIso, weekDays } from '../../../../utils/mobile/weekDays';

export interface WeekBodyProps {
  lessons: BlockLesson[];
  selectedIso: string;
  lessonDates: ReadonlySet<string>;
  nowNext: NowNext | null;
  onRoute: () => void;
  onSelectDay: (iso: string) => void;
  /** The whole calendar screen: a pull may start anywhere on it, as in Den. */
  pullSurfaceRef: RefObject<HTMLElement | null>;
}

/**
 * Týden under the header: what is on now, the week's days, the grid.
 *
 * The holiday banner stays Den's — the grid washes a holiday's column red. The
 * running lesson does not: "where do I go right now" is the one moment the
 * route is urgent, so it sits above the grid while a lesson runs — a compact
 * strip on a phone, the full card on an iPad (spec 2026-10-30, decision 8).
 *
 * A pull refreshes here too (decision 9) — the 5.4.0 grid had none, so the
 * same gesture did something in Den and nothing in Týden. The grid never
 * scrolls, so it is always "at its top"; a second finger or a sideways swipe
 * is not a pull (usePullToRefresh). The pull HINT stays Den's lesson.
 */
export function WeekBody({
  lessons,
  selectedIso,
  lessonDates,
  nowNext,
  onRoute,
  onSelectDay,
  pullSurfaceRef,
}: WeekBodyProps) {
  const wide = useWideViewport();
  const gridRef = useRef<HTMLDivElement>(null);
  const scheduleRefreshing = useAppStore((s) => s.scheduleRefreshing);
  const triggerScheduleRefresh = useAppStore((s) => s.triggerScheduleRefresh);
  const now = useAppStore((s) => s.now);
  const todayIso = toIso(now);
  const eventDays = useEventStartDays();
  // One answer for the grid's columns and the chips above them, so a day that
  // widens for a clash keeps its chip over it (weekLayout's weekColumnMinWidths).
  const days = weekDays(selectedIso, lessonDates, todayIso, eventDays).map(toIso);
  const columnMinWidths = weekColumnMinWidths(lessons, days, todayIso);
  // Society events under each day's name (RE-006, m6), the day a control that
  // opens them (RE-009).
  // The one-time lesson bubble (RE-009 variant A) comes first; the events'
  // bubble waits for it (Dominik: a seminar matters more than a party).
  const lessonHint = useLessonTapHint(
    hintLessons(
      days.map((iso) => lessons.filter((l) => l.date === toCompact(iso))),
      days.indexOf(todayIso),
      days.length,
      now
    )
  );
  const week = { ...useWeekDayEvents(days), eventHintWaits: lessonHint.pending };
  // How many installs use Týden at all — Tonda's "people pick a view once and
  // never switch", answered with a number (decision 15). A write, not a
  // fetch: the counter latches once per session, the database once a day.
  useEffect(() => {
    void trackFeatureSignal('calendar_week_view');
  }, []);
  return (
    <>
      {nowNext &&
        (wide ? (
          <NowNextCard data={nowNext} onRoute={onRoute} />
        ) : (
          <WeekNowStrip data={nowNext} onRoute={onRoute} />
        ))}
      <DayChips
        selectedIso={selectedIso}
        onSelect={onSelectDay}
        lessonDates={lessonDates}
        // No selection and no dots — see DayChips' `view`. The arrows and the
        // swipe move the week; a day with events opens them, and Den is the
        // bottom switch's alone (RE-009).
        view="week"
        week={week}
        columnMinWidths={columnMinWidths}
      />
      {/* The indicator is the grid's SIBLING, as in DayBody: the refresh
          holds the referenced element down while it runs, and that must be
          the grid, not the spinner (PR #618 review). */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <PullRefreshIndicator
          scrollerRef={gridRef}
          surfaceRef={pullSurfaceRef}
          refreshing={scheduleRefreshing}
          onRefresh={triggerScheduleRefresh}
        />
        <div ref={gridRef} className="relative flex min-h-0 flex-1 flex-col">
          <WeekGrid
            lessons={lessons}
            selectedIso={selectedIso}
            lessonDates={lessonDates}
            onSelectDay={onSelectDay}
            columnMinWidths={columnMinWidths}
            lessonHint={lessonHint}
          />
        </div>
      </div>
    </>
  );
}
