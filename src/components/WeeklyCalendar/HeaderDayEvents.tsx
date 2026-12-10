import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { useAppStore } from '../../store/useAppStore';
import { DayEventsBody } from '../CampusMap/DayEventsBody';
import { DayEventChip } from '../CampusMap/DayEventChip';
import { dayEventsTitle } from '../../utils/dayEvents';
import { trackFeatureSignal } from '../../api/featureUsage';
import type { MapEvent } from '../../types/events';
import type { WeekChipSlot } from '../../utils/weekEventChips';

/**
 * The extension's society events in its week (RE-006, RE-009, the phone's
 * rule): under a day's name in the header, a tag with the emoji and the title,
 * or the count on a day with more (DayEventChip, as Týden's); a multi-day
 * event alone on its days runs across them (`slot`, weekEventChips).
 *
 * The whole day's header is the control, its date, its name and its pill
 * (RE-009): a click opens a popover under the header, with the event's card
 * at once when there is one, or the day's list (emoji, title, time, place)
 * and from it a card. A day with none is a plain label with an empty slot of
 * the tag's height, so the row lines up across the week. Nothing among the
 * hours: a block there would sit on a lesson.
 *
 * `events` are already the day's visible ones (`eventsOnDay` over
 * `useVisibleMapEvents`); `children` is the day's date and name.
 */
export function HeaderDayEvents({
  dayIso,
  events,
  slot,
  alignLeft,
  onShowMap,
  children,
}: {
  dayIso: string;
  events: MapEvent[];
  /** What this day shows under its name: its tag, the run of an earlier one, or none. */
  slot: WeekChipSlot;
  /** The first two columns open their popover rightwards, like the menu's. */
  alignLeft: boolean;
  /** The extension's map view; a campus venue on the card goes there. */
  onShowMap?: () => void;
  children: ReactNode;
}) {
  const { t, language } = useTranslation();
  const markHintSeen = useAppStore((s) => s.markHintSeen);
  const [isOpen, setIsOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const open = openId ? events.find((e) => e.id === openId) : undefined;

  const close = () => {
    setIsOpen(false);
    setOpenId(null);
  };
  const show = () => {
    markHintSeen('event_tap');
    // One event is its card straight away; the back chevron needs a list.
    setOpenId(events.length === 1 ? (events[0]?.id ?? null) : null);
    setIsOpen(true);
  };

  // Close on a click outside or on Escape, as the menu's popover does.
  useEffect(() => {
    if (!isOpen) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  if (events.length === 0)
    return (
      <div className="flex h-full flex-col items-center justify-center">
        {children}
        <div className="mt-1 h-6" />
      </div>
    );

  return (
    // Not positioned: the popover hangs from the day's cell, under the header.
    <div ref={ref} className="h-full">
      <button
        type="button"
        data-testid="header-event-day"
        data-day-iso={dayIso}
        onClick={() => (isOpen ? close() : show())}
        // Named by what it shows, the date and the day, and the pill's count
        // for a screen reader (DayEventChip): no aria-label over them.
        aria-expanded={isOpen}
        title={t('mobile.calendar.eventsOnCount', { n: events.length })}
        className="group flex h-full w-full flex-col items-center justify-center rounded-md"
      >
        {children}
        <span className="mt-1 flex h-6 w-full">
          {slot.kind === 'chip' && (
            // 17px from one day's box to the next (the cell's padding twice
            // and its border): the first guess until the run is measured.
            <DayEventChip
              events={slot.events}
              span={slot.span}
              endIso={slot.endIso}
              bridge="17px"
              anchorIso={dayIso}
            />
          )}
          {/* Under a run from an earlier day: the count for a screen reader is
              still this day's own. */}
          {slot.kind === 'covered' && (
            <span className="sr-only">
              {t('mobile.calendar.eventsOnCount', { n: events.length })}
            </span>
          )}
        </span>
      </button>

      {isOpen && (
        <div
          data-testid="header-events-popover"
          className={`absolute top-full mt-1 w-96 max-w-[calc(100vw-4rem)] bg-base-100 rounded-box shadow-xl border border-base-300 overflow-hidden z-50 text-left ${alignLeft ? 'left-0' : 'right-0'}`}
        >
          <div className="flex items-center gap-1 px-2 pt-2 pb-1">
            {open && events.length > 1 && (
              <button
                type="button"
                onClick={() => setOpenId(null)}
                aria-label={t('common.back')}
                className="btn btn-ghost btn-xs btn-circle"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
            <span className="ml-1 text-sm font-bold text-base-content">
              {dayEventsTitle(dayIso, language, t)}
            </span>
            <button
              type="button"
              onClick={close}
              aria-label={t('common.close')}
              className="btn btn-ghost btn-xs btn-circle ml-auto"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="max-h-[70vh] overflow-y-auto pb-3">
            <DayEventsBody
              events={events}
              dayIso={dayIso}
              open={open}
              onOpen={setOpenId}
              onShowMap={() => {
                // The extension's twin of the phone's DayEventsSheet (spec 2026-12-10).
                void trackFeatureSignal('map_from_event');
                void trackFeatureSignal('map_event_opened');
                close();
                onShowMap?.();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
