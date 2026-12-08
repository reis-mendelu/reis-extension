import { EventRow } from './EventRow';
import { EventDetailCard } from './EventDetailCard';
import { formatEventWhen, clock } from './eventWhen';
import { timeOnDay } from '../../utils/dayEvents';
import { useTranslation } from '../../hooks/useTranslation';
import type { MapEvent } from '../../types/events';

/**
 * One calendar day's society events (RE-006): the list (emoji, title, time,
 * place), or the one the student opened as its card. The phone's sheet
 * (`DayEventsSheet`) and the extension's popover under a week day
 * (`WeeklyCalendar/HeaderDayEvents`) both show this, so the two cannot drift.
 * Each keeps which event is open itself: the sheet's back chevron lives in its
 * header, the popover's in its own.
 */
export function DayEventsBody({
  events,
  dayIso,
  open,
  onOpen,
  onShowMap,
}: {
  events: MapEvent[];
  dayIso: string;
  open: MapEvent | undefined;
  onOpen: (id: string) => void;
  /**
   * Closes the sheet or popover and shows the map: a campus venue on the card
   * focuses the map, which is hidden behind the calendar (review of #846).
   */
  onShowMap: () => void;
}) {
  const { t, language } = useTranslation();
  const locale = language === 'en' ? 'en-US' : 'cs-CZ';
  if (open)
    return (
      <div className="px-4">
        <EventDetailCard event={open} onShowMap={onShowMap} />
      </div>
    );
  return (
    <ul className="flex flex-col">
      {events.map((e) => (
        <li key={e.id}>
          <EventRow
            event={e}
            locale={locale}
            t={t}
            selected={false}
            onClick={() => onOpen(e.id)}
            lead={clock(timeOnDay(e, dayIso) ?? '')}
            // A trip names its span, as in the map list; a one-day event
            // needs no day line, the title above is the day.
            subline={
              e.endDate && e.endDate > e.date
                ? formatEventWhen({ ...e, time: null }, locale, t, undefined, { absolute: true })
                : null
            }
          />
        </li>
      ))}
      {events.length === 0 && (
        <li className="px-4 py-6 text-center text-sm text-base-content/60">
          {t('mobile.calendar.noEventsOnDay')}
        </li>
      )}
    </ul>
  );
}
