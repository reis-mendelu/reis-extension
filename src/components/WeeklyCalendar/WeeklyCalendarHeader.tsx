import { useEffect, useRef, useState } from 'react';
import { ChefHat } from 'lucide-react';
import type { DateInfo } from '../../types/calendarTypes';
import { useTranslation } from '../../hooks/useTranslation';
import { useAppStore } from '../../store/useAppStore';
import { useIsHalloween } from '../../hooks/ui/useHalloween';
import { Cobweb } from '../halloween/HalloweenArt';
import { menuForDay } from '../../utils/menuForDay';
import { MenuPopoverContent } from './MenuPopoverContent';
import { HeaderDayEvents } from './HeaderDayEvents';
import { weekEventChips } from '../../utils/weekEventChips';
import { useVisibleMapEvents } from '../../hooks/useVisibleMapEvents';
import { eventsOnDay } from '../../utils/dayEvents';
import { dateInfoIso, useFirstEventDay } from '../../hooks/useFirstEventDay';
import { EventTapHint } from '../CampusMap/EventTapHint';
import { useEventTapHint } from '../CampusMap/useEventTapHint';

// ─── WeeklyCalendarHeader ────────────────────────────────────────────────────

interface WeeklyCalendarHeaderProps {
  weekDates: DateInfo[];
  todayIndex: number;
  holidaysByDay: (string | null)[];
  /** Columns to label — five, or six/seven when the weekend is taught. */
  dayCount: number;
  /** Switches the extension to its map view (AppMain). */
  onShowMap?: () => void;
  /** The lesson bubble comes first: the event one waits for it (useEventTapHint). */
  eventHintWaits?: boolean;
}

export function WeeklyCalendarHeader({
  weekDates,
  todayIndex,
  holidaysByDay,
  dayCount,
  onShowMap,
  eventHintWaits = false,
}: WeeklyCalendarHeaderProps) {
  const { t, language } = useTranslation();
  const dayKeys = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const menu = useAppStore((s) => s.menu);
  const halloween = useIsHalloween();
  // Society events (RE-006): a row of emoji under each day's name. The header
  // grows for it whenever any event is visible at all, in every week, so the
  // hours below never jump when the student pages to a week with none.
  const visibleEvents = useVisibleMapEvents();
  const showEvents = visibleEvents.length > 0;
  const colIso = (d: DateInfo | undefined) => (d ? dateInfoIso(d) : '');
  // The one-time bubble (RE-009) points at the week's first day with events.
  const colIsos = weekDates.slice(0, dayCount).map(dateInfoIso);
  const firstEventIso = useFirstEventDay(colIsos);
  // Each day's tag, a multi-day event running across its days (weekEventChips).
  const chipSlots = weekEventChips(
    colIsos,
    new Map(colIsos.map((iso) => [iso, eventsOnDay(visibleEvents, iso)]))
  );
  const hint = useEventTapHint(firstEventIso, eventHintWaits);

  const locale = language === 'en' ? 'en-GB' : 'cs-CZ';

  const [openDayKey, setOpenDayKey] = useState<string | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    if (openDayKey === null) return;
    const handler = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpenDayKey(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [openDayKey]);

  return (
    <div
      className={`relative z-20 flex border-b border-base-300 bg-base-100 flex-shrink-0 ${showEvents ? 'h-[74px]' : 'h-[48px]'}`}
      data-testid="weekly-calendar-header"
      // Where a multi-day tag measures its last day (DayEventChip).
      data-week-row
    >
      {/* The corner above the hours never holds a day or a lesson, which is
          why the Halloween week's cobweb lives here. */}
      <div className="w-12 border-r border-base-300 bg-base-200">
        {halloween && <Cobweb className="h-full w-full text-base-content/25" />}
      </div>
      {Array.from({ length: dayCount }, (_, i) => i).map((index) => {
        const dateInfo = weekDates[index];
        const isToday = index === todayIndex;
        const holiday = holidaysByDay[index];
        // The column's day, 'YYYY-MM-DD'; also the key of its open popover.
        const colDateKey = colIso(dateInfo);
        const colDate = new Date(`${colDateKey}T00:00:00`);
        // The hat goes where SKM serves; S-klub joins inside, as a tab.
        const hasMenu = !holiday && !!dateInfo && menuForDay(menu, colDate).length > 0;
        const isOpen = openDayKey === colDateKey;
        const dayLabel = (
          <>
            <div
              className={`text-lg font-semibold leading-tight ${holiday ? 'text-[var(--tone-error)]' : isToday ? 'text-current-day' : 'text-base-content'}`}
            >
              {dateInfo?.day}
            </div>
            <div
              className={`text-[13px] leading-tight ${holiday ? 'text-error' : 'text-base-content'}`}
            >
              {t(`days.${dayKeys[index]}`)}
            </div>
          </>
        );

        return (
          <div
            key={index}
            className={`flex-1 relative py-1 px-2 text-center border-r border-base-300 last:border-r-0
                                   ${isToday ? 'bg-current-day-header' : ''}`}
          >
            {showEvents && dateInfo ? (
              <HeaderDayEvents
                dayIso={colDateKey}
                events={eventsOnDay(visibleEvents, colDateKey)}
                slot={chipSlots[index] ?? { kind: 'none' }}
                alignLeft={index <= 1}
                onShowMap={onShowMap}
              >
                {dayLabel}
              </HeaderDayEvents>
            ) : (
              <div className="flex flex-col items-center justify-center h-full">{dayLabel}</div>
            )}

            {/* ChefHat — on every day with menu data */}
            {hasMenu && (
              <div
                ref={isOpen ? popoverRef : undefined}
                // Above the day's tag, which runs the cell's full width.
                className={`absolute top-0 right-1 flex items-center ${showEvents ? 'bottom-7' : 'bottom-0'}`}
              >
                <button
                  type="button"
                  onClick={() => setOpenDayKey(isOpen ? null : colDateKey)}
                  className={`btn btn-ghost btn-xs btn-circle p-0 min-h-0 h-7 w-7 transition-colors ${
                    isOpen
                      ? 'text-primary bg-primary/10'
                      : 'text-base-content/30 hover:text-base-content'
                  }`}
                  title={t('menu.title')}
                  aria-label={t('menu.title')}
                  aria-expanded={isOpen}
                >
                  <ChefHat className="w-5 h-5" />
                </button>

                {isOpen && (
                  <div
                    className={`absolute top-full mt-1 w-96 max-w-[calc(100vw-4rem)] bg-base-100 rounded-box shadow-xl border border-base-300 overflow-hidden z-50 text-left ${index <= 1 ? 'left-0' : 'right-0'}`}
                  >
                    <div className="flex items-center gap-2 px-3 pt-3 pb-1">
                      <ChefHat className="w-4 h-4 text-primary" />
                      <span className="text-xs font-bold text-base-content">{t('menu.title')}</span>
                      <span className="ml-auto text-xs text-base-content/70">
                        {colDate.toLocaleDateString(locale, {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'numeric',
                        })}
                      </span>
                    </div>
                    <MenuPopoverContent
                      key={colDateKey}
                      dayIso={colDateKey}
                      onClose={() => setOpenDayKey(null)}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
      {hint.show && firstEventIso && (
        <EventTapHint anchorIso={firstEventIso} pointer="click" onDismiss={hint.dismiss} />
      )}
    </div>
  );
}
