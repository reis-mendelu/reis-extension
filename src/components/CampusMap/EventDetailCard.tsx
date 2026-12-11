import { ExternalLink, CalendarDays } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { useSociety } from '../../hooks/useSociety';
import { SocietyLogo } from '../SocietyLogo';
import { formatEventWhen, formatEventCountdown } from './eventWhen';
import { AddToCalendarButton } from './AddToCalendarButton';
import { EventVenueLine } from './EventVenueLine';
import { EventPoster } from './EventImage';
import { eventDetailsLink } from './eventLinks';
import { SocietyEventMenu } from './SocietyEventMenu';
import { useCoHosts, hostNames } from './useEventHosts';
import type { MapEvent } from '../../types/events';

// Bottom-left detail body for a selected event — a read-only preview shown to
// students and societies alike: a small society avatar + title + host, then the
// facts (when / where) and More info. Nothing social: no RSVP, no count (spec
// 2026-10-08 — an event to go to, shown quietly). The one choice is the quiet ⋯
// beside the host (SocietyEventMenu, RE-010): add or hide the society. A society edits/deletes its own events from the "Moje akce" panel, so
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
export function EventDetailCard({
  event,
  flush = false,
  compact = false,
  onShowMap,
}: {
  event: MapEvent;
  flush?: boolean;
  /** The phone's card over the map: no poster and two lines of the society's
   *  words, so the map stays in view. Tapping it opens the whole event. */
  compact?: boolean;
  /** Off the map (the calendar's day list): bring the map up for a campus venue. */
  onShowMap?: () => void;
}) {
  const { t, language } = useTranslation();
  // A non-empty id always resolves: unknown ids get the neutral society.
  const soc = useSociety(event.societyId)!;
  // Posted by more than one society (utils/sameOccasion): name them all, and
  // show the second one's logo on the first, like a collab post.
  const coHosts = useCoHosts(event);
  const locale = language === 'en' ? 'en-US' : 'cs-CZ';
  // One way to say when, the same as the card, the rows and Novinky
  // (formatEventWhen): "St 9. 12. · od 17:00 · za 4 dny" (mockup m2), a trip
  // as its range ("Po 7. 12. – Ne 13. 12."), one under way as "Probíhá".
  const when = formatEventWhen(event, locale, t, undefined, { absolute: true });
  const countdown = formatEventCountdown(event, t);
  const dateLabel = [when, countdown].filter(Boolean).join(' · ');
  const details = eventDetailsLink(event, soc);

  return (
    <div className={flush ? '' : 'overflow-hidden rounded-lg border border-base-300 bg-base-100'}>
      {/* The society's poster leads the card when it has one (RE-007, m7). */}
      {!compact && (
        <EventPoster
          event={event}
          alt={t('map.posterAlt', { title: event.title })}
          inPanel={flush}
        />
      )}
      <div className="space-y-3 p-3">
        {/* identity: avatar + title + host, and the ⋯ whose menu wraps below */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="relative shrink-0">
            <SocietyLogo
              society={soc}
              className="h-11 w-11 rounded-xl ring-1 ring-base-300 text-sm"
            />
            {coHosts[0] && (
              <span data-testid="event-cohost-logo" className="absolute -bottom-1.5 -right-1.5">
                <SocietyLogo
                  society={coHosts[0]}
                  className="h-6 w-6 rounded-lg ring-2 ring-base-100 text-[9px]"
                />
              </span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 font-bold leading-tight text-base-content">
              {event.title}
            </h3>
            <span className="block min-w-0 truncate text-xs text-base-content/60">
              {t('map.hostedBy')} {hostNames([soc, ...coHosts], language)}
            </span>
          </div>
          <SocietyEventMenu society={soc} />
        </div>

        {/* The society's own words, when it wrote any. pre-line keeps the
            line breaks it typed without letting them widen the card. */}
        {event.description && (
          <p
            className={`whitespace-pre-line break-words text-sm text-base-content/80 ${
              compact ? 'line-clamp-2' : ''
            }`}
          >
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
          <EventVenueLine event={event} onShowMap={onShowMap} />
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
