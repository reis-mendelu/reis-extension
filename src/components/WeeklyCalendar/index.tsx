import { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { SubjectFileDrawer } from '../SubjectFileDrawer';
import { useAppStore } from '../../store/useAppStore';
import { HOURS } from './utils';
import { useCalendarData } from './useCalendarData';
import { hintLessons } from '../hints/hintLesson';
import { LessonTapHint } from '../hints/LessonTapHint';
import { useLessonTapHint } from '../hints/useLessonTapHint';
import { dateInfoIso, useFirstEventDay } from '../../hooks/useFirstEventDay';
import { WeeklyCalendarHeader } from './WeeklyCalendarHeader';
import { WeeklyCalendarGrid } from './WeeklyCalendarGrid';
import { CurrentTimeIndicator } from './CurrentTimeIndicator';
import { WeeklyCalendarDay } from './WeeklyCalendarDay';
import { DailyView } from './DailyView';
import { CustomEventModal } from '../CustomEventModal';
import { useIsMobile } from '../../hooks/ui/useIsMobile';
import { useTranslation } from '../../hooks/useTranslation';
import type { BlockLesson, CalendarCustomEvent } from '../../types/calendarTypes';
import { useScreenSignal } from '../../hooks/useScreenSignal';
import { UnreadablePage } from '../SendPage/UnreadablePage';
import { useUnreadable } from '../SendPage/useUnreadable';

const TOTAL_HOURS = 14;

export function WeeklyCalendar({
  initialDate = new Date(),
  countVisit = true,
  onPrevWeek,
  onNextWeek,
  onShowMap,
}: {
  initialDate?: Date;
  /** False while the app is still restoring the saved view (AppMain). */
  countVisit?: boolean;
  onPrevWeek?: () => void;
  onNextWeek?: () => void;
  /** The map view, for a society event's campus venue opened from the header. */
  onShowMap?: () => void;
}) {
  // Not until the saved view is restored: useAppLogic boots on 'calendar' and
  // then reads the saved view, so a student who left reIS on Předměty would
  // otherwise count as having opened the calendar.
  useScreenSignal('screen_calendar', countVisit);
  const language = useAppStore((state) => state.language);
  const isLanguageLoading = useAppStore((state) => state.isLanguageLoading);
  const isMobile = useIsMobile();
  const {
    weekDates,
    lessonsByDay,
    holidaysByDay,
    todayIndex,
    showSkeleton: dataLoading,
    visibleDayCount,
    visibleScheduleData,
    isOutsideTeachingPeriod,
  } = useCalendarData(initialDate);
  const { t } = useTranslation();
  // Unreadable with nothing cached: the whole term is empty, not this week.
  const scheduleUnreadable = useUnreadable('schedule');
  // Nothing at all to show, the student's own events included.
  const noLessonsAtAll = useAppStore(
    (s) => s.schedule.data.length === 0 && s.customEvents.length === 0
  );
  // And never over anything the week does show (an exam, an own event).
  const unreadable = scheduleUnreadable && noLessonsAtAll && visibleScheduleData.length === 0;
  const [selected, setSelected] = useState<BlockLesson | null>(null);
  const markHintSeen = useAppStore((s) => s.markHintSeen);

  const [pendingCreate, setPendingCreate] = useState<{
    date: string;
    startTime: string;
    endTime: string;
    anchor?: { x: number; y: number };
  } | null>(null);
  const [editingCustomEvent, setEditingCustomEvent] = useState<{
    event: CalendarCustomEvent;
    anchor?: { x: number; y: number };
  } | null>(null);
  const addCalendarCustomEvent = useAppStore((state) => state.addCalendarCustomEvent);
  const updateCalendarCustomEvent = useAppStore((state) => state.updateCalendarCustomEvent);
  const removeCalendarCustomEvent = useAppStore((state) => state.removeCalendarCustomEvent);

  // Show skeletons if either data is loading (initial) or language is still being determined
  const showSkeleton = dataLoading || isLanguageLoading;

  // The one-time lesson bubble (RE-009 variant A), after the event one in the
  // header. It replaced the old pulsing dot (CalendarHint), which said the
  // same on hover only, and keeps its flag.
  const firstEventIso = useFirstEventDay(weekDates.slice(0, visibleDayCount).map(dateInfoIso));
  const lessonHint = useLessonTapHint(
    showSkeleton ? [] : hintLessons(lessonsByDay, todayIndex, visibleDayCount, new Date()),
    firstEventIso
  );

  const handleEventClick = (lesson: BlockLesson, anchor?: { x: number; y: number }) => {
    if (lesson.isCustom && lesson.customEventId) {
      const event = useAppStore
        .getState()
        .customEvents.find((ce: CalendarCustomEvent) => ce.id === lesson.customEventId);
      if (!event) return;
      setEditingCustomEvent({ event, anchor });
      return;
    }
    setSelected(lesson);
    markHintSeen('calendar_event_click');
  };

  if (isMobile) {
    // The narrow extension calendar: the same state, in place of the day view.
    if (!showSkeleton && unreadable) {
      return (
        <div className="flex h-full items-center justify-center bg-base-100">
          <UnreadablePage page="schedule" />
        </div>
      );
    }
    return (
      <div className="flex h-full overflow-hidden flex-col font-inter bg-base-100">
        <DailyView
          weekDates={weekDates}
          lessonsByDay={lessonsByDay}
          holidaysByDay={holidaysByDay}
          todayIndex={todayIndex}
          showSkeleton={showSkeleton}
          language={language}
          onPrevWeek={onPrevWeek}
          onNextWeek={onNextWeek}
          isOutsideTeachingPeriod={isOutsideTeachingPeriod}
          onEventClick={handleEventClick}
          onCreateEvent={(date, startTime, endTime, anchor) =>
            setPendingCreate({ date, startTime, endTime, anchor })
          }
        />
        <SubjectFileDrawer
          lesson={selected}
          isOpen={!!selected}
          onClose={() => setSelected(null)}
        />
        {pendingCreate && (
          <CustomEventModal
            mode="create"
            initialDate={pendingCreate.date}
            initialStart={pendingCreate.startTime}
            initialEnd={pendingCreate.endTime}
            anchor={pendingCreate.anchor}
            onClose={() => setPendingCreate(null)}
            onSave={(data: Omit<CalendarCustomEvent, 'id'>) => {
              addCalendarCustomEvent({ id: crypto.randomUUID(), ...data });
              setPendingCreate(null);
            }}
          />
        )}
        {editingCustomEvent && (
          <CustomEventModal
            mode="edit"
            event={editingCustomEvent.event}
            anchor={editingCustomEvent.anchor}
            onClose={() => setEditingCustomEvent(null)}
            onSave={(data: Omit<CalendarCustomEvent, 'id'>) => {
              updateCalendarCustomEvent(editingCustomEvent.event.id, data);
              setEditingCustomEvent(null);
            }}
            onDelete={() => {
              removeCalendarCustomEvent(editingCustomEvent.event.id);
              setEditingCustomEvent(null);
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full overflow-hidden flex-col font-inter bg-base-100">
      {/* Study Jam Time Selection Hint Banner */}
      <AnimatePresence></AnimatePresence>

      <WeeklyCalendarHeader
        weekDates={weekDates}
        todayIndex={todayIndex}
        holidaysByDay={holidaysByDay}
        dayCount={visibleDayCount}
        onShowMap={onShowMap}
      />
      <div className="flex-1 overflow-hidden">
        <div className="flex h-full">
          <div className="w-12 flex-shrink-0 border-r border-base-300 bg-base-200 relative">
            {HOURS.map((hour, i) => (
              <div
                key={hour}
                className="absolute left-0 right-0 text-xs text-base-content/80 text-right pr-1 leading-none"
                style={{
                  top: `${(i / TOTAL_HOURS) * 100}%`,
                  transform: i > 0 ? 'translateY(-50%)' : undefined,
                }}
              >
                {hour}
              </div>
            ))}
          </div>
          <div className="flex-1 relative flex">
            {lessonHint.anchorKeys.length > 0 && (
              <LessonTapHint
                anchorKeys={lessonHint.anchorKeys}
                pointer="click"
                onDismiss={lessonHint.dismiss}
              />
            )}
            <WeeklyCalendarGrid dayCount={visibleDayCount} />
            <CurrentTimeIndicator todayIndex={todayIndex} dayCount={visibleDayCount} />
            {!showSkeleton && unreadable && (
              <div className="absolute inset-0 z-20 flex items-center justify-center bg-base-100/95">
                <UnreadablePage page="schedule" />
              </div>
            )}
            {!showSkeleton && !unreadable && visibleScheduleData.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
                <p className="text-base-content/40 text-sm font-medium">
                  {t(isOutsideTeachingPeriod ? 'calendar.outsideSemester' : 'calendar.emptyWeek')}
                </p>
              </div>
            )}
            {Array.from({ length: visibleDayCount }, (_, i) => i).map((i) => {
              const wd = weekDates[i];
              const dayKey = wd
                ? `${wd.year}${wd.month.padStart(2, '0')}${wd.day.padStart(2, '0')}`
                : null;
              const confirmed =
                pendingCreate && dayKey === pendingCreate.date
                  ? { startTime: pendingCreate.startTime, endTime: pendingCreate.endTime }
                  : undefined;
              return (
                <WeeklyCalendarDay
                  key={i}
                  date={wd}
                  lessons={lessonsByDay[i] || []}
                  holiday={holidaysByDay[i]}
                  isToday={i === todayIndex}
                  showSkeleton={showSkeleton}
                  onEventClick={handleEventClick}
                  language={language}
                  confirmedGhost={confirmed}
                  onCreateEvent={(date, startTime, endTime, anchor) =>
                    setPendingCreate({ date, startTime, endTime, anchor })
                  }
                />
              );
            })}
          </div>
        </div>
      </div>
      <SubjectFileDrawer lesson={selected} isOpen={!!selected} onClose={() => setSelected(null)} />

      {pendingCreate && (
        <CustomEventModal
          mode="create"
          initialDate={pendingCreate.date}
          initialStart={pendingCreate.startTime}
          initialEnd={pendingCreate.endTime}
          anchor={pendingCreate.anchor}
          onClose={() => setPendingCreate(null)}
          onSave={(data: Omit<CalendarCustomEvent, 'id'>) => {
            addCalendarCustomEvent({ id: crypto.randomUUID(), ...data });
            setPendingCreate(null);
          }}
        />
      )}

      {editingCustomEvent && (
        <CustomEventModal
          mode="edit"
          event={editingCustomEvent.event}
          anchor={editingCustomEvent.anchor}
          onClose={() => setEditingCustomEvent(null)}
          onSave={(data: Omit<CalendarCustomEvent, 'id'>) => {
            updateCalendarCustomEvent(editingCustomEvent.event.id, data);
            setEditingCustomEvent(null);
          }}
          onDelete={() => {
            removeCalendarCustomEvent(editingCustomEvent.event.id);
            setEditingCustomEvent(null);
          }}
        />
      )}
    </div>
  );
}

export default WeeklyCalendar;
