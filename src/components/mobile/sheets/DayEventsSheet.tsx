import { useState } from 'react';
import { Sheet } from '../primitives/Sheet';
import { SheetHeader } from '../primitives/SheetHeader';
import { useTranslation } from '../../../hooks/useTranslation';
import { useVisibleMapEvents } from '../../../hooks/useVisibleMapEvents';
import { EventRow } from '../../CampusMap/EventRow';
import { EventDetailCard } from '../../CampusMap/EventDetailCard';
import { formatEventWhen } from '../../CampusMap/eventWhen';
import { eventsOnDay, timeOnDay, clockLabel } from '../../../utils/mobile/dayEvents';

/**
 * One calendar day's society events (RE-006), opened from the Den strip or a
 * day's emoji in Týden: the list (emoji, title, time, place), or one event's
 * card. A bottom sheet over the calendar, on purpose: opening the map instead
 * would lose the week the student was reading. Dragged down, it closes.
 *
 * Opened on one event (the strip's title), it shows that card at once; the
 * back chevron then leads to the day's list when the day has more than one.
 */
export function DayEventsSheet({
  sheet,
  onClose,
}: {
  sheet: { dayIso: string; eventId?: string };
  onClose: () => void;
}) {
  const { t, language } = useTranslation();
  const locale = language === 'en' ? 'en-US' : 'cs-CZ';
  const events = eventsOnDay(useVisibleMapEvents(), sheet.dayIso);
  const [openId, setOpenId] = useState<string | null>(sheet.eventId ?? null);
  const open = openId ? events.find((e) => e.id === openId) : undefined;
  const day = new Date(`${sheet.dayIso}T00:00:00`).toLocaleDateString(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
  });
  const title = t('mobile.calendar.eventsOn', { day: day.charAt(0).toUpperCase() + day.slice(1) });

  return (
    <Sheet size="content" onClose={onClose}>
      <SheetHeader
        title={title}
        onClose={onClose}
        onBack={open && events.length > 1 ? () => setOpenId(null) : undefined}
      />
      <div data-testid="day-events-sheet" className="overflow-y-auto pb-4">
        {open ? (
          <div className="px-4">
            <EventDetailCard event={open} />
          </div>
        ) : (
          <ul className="flex flex-col">
            {events.map((e) => (
              <li key={e.id}>
                <EventRow
                  event={e}
                  locale={locale}
                  t={t}
                  selected={false}
                  onClick={() => setOpenId(e.id)}
                  lead={clockLabel(timeOnDay(e, sheet.dayIso) ?? '') || ''}
                  // A trip names its span, as in the map list; a one-day event
                  // needs no day line, the sheet's title is the day.
                  subline={
                    e.endDate && e.endDate > e.date
                      ? formatEventWhen({ ...e, time: null }, locale, t, undefined, {
                          absolute: true,
                        })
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
        )}
      </div>
    </Sheet>
  );
}
