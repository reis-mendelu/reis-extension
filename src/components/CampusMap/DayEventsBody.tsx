import { EventRow } from './EventRow';
import { EventDetailCard } from './EventDetailCard';
import { formatEventWhen } from './eventWhen';
import { timeOnDay, clockLabel } from '../../utils/mobile/dayEvents';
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
}: {
  events: MapEvent[];
  dayIso: string;
  open: MapEvent | undefined;
  onOpen: (id: string) => void;
}) {
  const { t, language } = useTranslation();
  const locale = language === 'en' ? 'en-US' : 'cs-CZ';
  if (open)
    return (
      <div className="px-4">
        <EventDetailCard event={open} />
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
            lead={clockLabel(timeOnDay(e, dayIso) ?? '') || ''}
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

/** "Akce · Pondělí 8. 12." — the sheet's and the popover's title. */
export function dayEventsTitle(
  dayIso: string,
  language: string,
  t: (key: string, params?: Record<string, string | number>) => string
): string {
  const locale = language === 'en' ? 'en-US' : 'cs-CZ';
  const day = new Date(`${dayIso}T00:00:00`).toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
  });
  return t('mobile.calendar.eventsOn', { day: day.charAt(0).toUpperCase() + day.slice(1) });
}
