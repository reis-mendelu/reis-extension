import { ExternalLink, CalendarDays } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { useSociety } from '../../hooks/useSociety';
import { SocietyLogo } from '../SocietyLogo';
import { parseEventDate } from './eventHelpers';
import { formatEventWhen, formatEventCountdown } from './eventWhen';
import { AddToCalendarButton } from './AddToCalendarButton';
import { EventVenueLine } from './EventVenueLine';
import { EventPoster } from './EventImage';
import { eventDetailsLink } from './eventLinks';
import type { MapEvent } from '../../types/events';

// Bottom-left detail body for a selected event — a read-only preview shown to
// students and societies alike: a small society avatar + title + host, then the
// facts (when / where) and More info. Nothing social: no follow, no
// RSVP, no count (spec 2026-10-08 — an event to go to, shown quietly). A society edits/deletes its own events from the "Moje akce" panel, so
// this card carries no authoring controls (keeps management in one place).
/**
 * `flush` drops the card's own frame.
 *
 * Inside the tablet rail the frame is a box drawn inside a box: the rail is
 * already a bordered, rounded panel, and a second one 16px in is the classic
 * nested-card look that stops a sidebar reading as native. The desktop's
 * floating DetailPanel and the phone's sheet both still want it — there the
 * card IS the surface.
 */
export function EventDetailCard({ event, flush = false }: { event: MapEvent; flush?: boolean }) {
  const { t, language } = useTranslation();
  // A non-empty id always resolves: unknown ids get the neutral society.
  const soc = useSociety(event.societyId)!;
  const locale = language === 'en' ? 'en-US' : 'cs-CZ';
  // A multi-day event (a trip) shows its whole span, so the card never reads as
  // a one-evening event; formatRange keeps it one locale-ordered line
  // ("po 23. 11. – ne 29. 11.", "Mon, November 23 – Sun, November 29"). `>`
  // rather than `!==`: older engines throw on a reversed range.
  const dateFormat = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
  });
  const isSpan = !!event.endDate && event.endDate > event.date;
  // One day: "St 9. 12. · 17:00 · za 4 dny", in formatEventWhen's words (mockup
  // m2). A span keeps its locale-ordered range; a trip under way says "Probíhá".
  const day = isSpan
    ? dateFormat.formatRange(parseEventDate(event.date), parseEventDate(event.endDate!))
    : formatEventWhen(event, locale, t, undefined, { absolute: true });
  const countdown = formatEventCountdown(event, t);
  const spanTime = isSpan && event.time ? event.time.replace(/^0(\d):/, '$1:') : null;
  const dateLabel = [day, spanTime, countdown].filter(Boolean).join(' · ');
  const details = eventDetailsLink(event, soc);

  return (
    <div className={flush ? '' : 'overflow-hidden rounded-lg border border-base-300 bg-base-100'}>
      {/* The society's poster leads the card when it has one (RE-007, m7). */}
      <EventPoster event={event} alt={t('map.posterAlt', { title: event.title })} />
      <div className="space-y-3 p-3">
        {/* identity: avatar + title + host */}
        <div className="flex items-center gap-3">
          <SocietyLogo
            society={soc}
            className="h-11 w-11 rounded-xl ring-1 ring-base-300 text-sm"
          />
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 font-bold leading-tight text-base-content">
              {event.title}
            </h3>
            <span className="block min-w-0 truncate text-xs text-base-content/60">
              {t('map.hostedBy')} {soc.shortName}
            </span>
          </div>
        </div>

        {/* The society's own words, when it wrote any. pre-line keeps the
            line breaks it typed without letting them widen the card. */}
        {event.description && (
          <p className="whitespace-pre-line break-words text-sm text-base-content/80">
            {event.description}
          </p>
        )}

        {/* the facts */}
        <div className="space-y-1.5">
          {/* The when is the card's headline fact (mockup m2): full strength. */}
          <div className="flex items-center gap-1.5 text-sm font-semibold text-base-content">
            <CalendarDays size={13} className="shrink-0 text-base-content/70" />
            <span>{dateLabel}</span>
          </div>
          <EventVenueLine event={event} />
        </div>

        <AddToCalendarButton event={event} />

        {/* Small, under the one button: "Více informací", to the event's own
            page or, with none, the society's Instagram (eventDetailsLink). */}
        {details && (
          <a
            href={details.href}
            target="_blank"
            rel="noopener noreferrer"
            // No onClick of its own: on Capacitor installExternalLinkHandler
            // (capture phase) already opens every target=_blank link in the
            // in-app browser, and a second open here showed the page twice.
            className="flex items-center justify-center gap-1 text-sm text-base-content/60 hover:underline"
          >
            {t('map.moreInfo')} <ExternalLink size={12} aria-hidden />
          </a>
        )}
      </div>
    </div>
  );
}
