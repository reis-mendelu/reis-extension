import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { eventEmojiSrc } from '../../data/eventEmoji';
import { DayEventsBody } from '../CampusMap/DayEventsBody';
import { dayEventsTitle } from '../../utils/dayEvents';
import type { MapEvent } from '../../types/events';

/** Two pictures and then a count, as on the phone's Týden. */
const MAX_EMOJI = 2;

/**
 * The extension's society events in its week (RE-006, the phone's rule):
 * under a day's name in the header, the emoji of what is on, at most two and
 * then "+N". A click opens the day's list in a popover under the header, and
 * from it one event's card. Nothing among the hours: a block there would sit
 * on a lesson.
 *
 * `events` are already the day's visible ones (`eventsOnDay` over
 * `useVisibleMapEvents`), so an empty day renders an empty slot of the same
 * height and the row lines up across the week.
 */
export function HeaderDayEvents({
  dayIso,
  events,
  alignLeft,
  onShowMap,
}: {
  dayIso: string;
  events: MapEvent[];
  /** The first two columns open their popover rightwards, like the menu's. */
  alignLeft: boolean;
  /** The extension's map view; a campus venue on the card goes there. */
  onShowMap?: () => void;
}) {
  const { t, language } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const open = openId ? events.find((e) => e.id === openId) : undefined;

  const close = () => {
    setIsOpen(false);
    setOpenId(null);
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

  if (events.length === 0) return <div className="h-6" />;
  const more = events.length - MAX_EMOJI;

  return (
    // Not positioned: the popover hangs from the day's cell, under the header.
    <div ref={ref}>
      <button
        type="button"
        data-testid="header-event-day"
        data-day-iso={dayIso}
        onClick={() => (isOpen ? close() : setIsOpen(true))}
        aria-label={t('mobile.calendar.eventsOnCount', { n: events.length })}
        aria-expanded={isOpen}
        title={t('mobile.calendar.eventsOnCount', { n: events.length })}
        className={`mx-auto flex h-6 items-center rounded-md px-1.5 transition-colors ${
          isOpen ? 'bg-primary/10' : 'hover:bg-base-content/10'
        }`}
      >
        {/* "+N" beside the pictures, not a badge on them as on the phone: a
            desktop column is wide enough, and a badge reached into the name. */}
        <span className="flex items-center gap-0.5">
          {events.slice(0, MAX_EMOJI).map((e) => (
            <img key={e.id} src={eventEmojiSrc(e)} alt="" className="h-[18px] w-[18px]" />
          ))}
          {more > 0 && (
            <span
              data-testid="header-event-more"
              className="ml-0.5 rounded-full bg-primary px-1 text-[10px] font-bold leading-[14px] text-primary-content"
            >
              +{more}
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
