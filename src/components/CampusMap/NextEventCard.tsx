import { ExternalLink } from 'lucide-react';
import { eventEmojiSrc } from '../../data/eventEmoji';
import { useSociety } from '../../hooks/useSociety';
import { useTranslation } from '../../hooks/useTranslation';
import { AddToCalendarButton } from './AddToCalendarButton';
import { Body } from './EventRow';
import { formatEventCountdown, formatEventWhen } from './eventWhen';
import type { MapEvent } from '../../types/events';

/**
 * The big "Nejbližší" card at the top of the map's event list (RE-002,
 * mockup m3): the soonest event, with its countdown, its place and who runs
 * it, and "Do kalendáře" one tap away. It is the same event the closed sheet's
 * peek band names (MapSheetPeek, sortByDate(...)[0]), so opening the sheet
 * from the band lands on the thing the band promised.
 *
 * The card replaces that event's row instead of repeating it: the list below
 * starts with the second event. Its body behaves like a row (opens the event
 * card, or leaves the app for an event with nothing to expand); the calendar
 * button is a sibling, never nested inside the body.
 */
export function NextEventCard({
  event,
  selected,
  href,
  onOpen,
}: {
  event: MapEvent;
  selected: boolean;
  href?: string;
  onOpen: () => void;
}) {
  const { t, language } = useTranslation();
  const locale = language === 'en' ? 'en-US' : 'cs-CZ';
  const society = useSociety(event.societyId);
  const countdown = formatEventCountdown(event, t);
  const when = formatEventWhen(event, locale, t, new Date(), { absolute: true });
  const place = event.location?.trim() || (event.coord ? t('map.venueOnMap') : null);

  return (
    <div
      data-testid="next-event-card"
      className={`mx-3 mb-2 mt-1 rounded-2xl border p-3 ${
        selected ? 'border-primary bg-primary/15' : 'border-primary/30 bg-primary/10'
      }`}
    >
      <Body href={href} onClick={onOpen} className="block w-full text-left">
        <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--tone-primary)]">
          {countdown ? `${t('map.nextUp')} · ${countdown}` : t('map.nextUp')}
          {href && (
            <ExternalLink
              size={12}
              aria-hidden
              data-testid="event-row-external"
              className="ml-auto text-base-content/50"
            />
          )}
        </span>
        <span className="mt-2 flex items-center gap-3">
          <span className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl">
            {event.imageUrl ? (
              <img src={event.imageUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center bg-base-content/5">
                <img src={eventEmojiSrc(event)} alt="" className="h-7 w-7" />
              </span>
            )}
          </span>
          <span className="min-w-0 flex-1 text-lg font-bold leading-tight text-base-content">
            {event.title}
          </span>
        </span>
        {/* m3: the when bold and in the ink, the place in lime, who runs it
            grey — the line is read left to right as "when, where, who". */}
        <span className="mt-2 block text-[12.5px] text-base-content/60">
          <span className="font-bold text-base-content">{when}</span>
          {place && (
            <>
              {' · '}
              <span className="font-bold text-[var(--tone-primary)]">{place}</span>
            </>
          )}
          {society && ` · ${society.name}`}
        </span>
      </Body>
      <AddToCalendarButton event={event} className="btn btn-primary btn-sm btn-block mt-3" />
    </div>
  );
}
