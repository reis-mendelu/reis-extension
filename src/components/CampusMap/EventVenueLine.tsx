import { MapPin, Navigation } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useTranslation } from '../../hooks/useTranslation';
import roomsIndexJson from '../../data/map/rooms-index.json';
import { roomCodeToName } from './mapHelpers';
import { eventBuilding } from './eventBuilding';
import type { RoomIndexEntry } from '../../types/campusMap';
import { EventVenueNavLink } from './EventVenueNavLink';
import type { MapEvent } from '../../types/events';

const INDEX = roomsIndexJson as RoomIndexEntry[];

/**
 * Mockup m2: the place in lime and bold, with no underline. `hover:underline`
 * is gone because a tap on a phone leaves the hover state behind, so the
 * phone showed an underline the extension did not (Elijah, 6 December 2026).
 * The same class on both kinds of venue, so a room and a street look alike.
 */
const VENUE_LINK = 'flex items-center gap-1.5 text-sm font-bold text-[var(--tone-primary)]';

/**
 * `onShowMap` brings the map on screen after a venue is focused on it. The
 * map's own card needs none, the map is already there; a card shown over the
 * calendar (RE-006) does, or the tap would move a map nobody sees. On that
 * card a place in town shows the event on reIS's map too (Dominik, 10. 12.),
 * and nothing on it leaves for Maps: the map comes first, and its own card
 * has the one "Otevřít v mapách" button (Dominik, 12. 12.).
 */
export function EventVenueLine({ event, onShowMap }: { event: MapEvent; onShowMap?: () => void }) {
  const focusRoom = useAppStore((s) => s.focusRoomByCode);
  const focusBuilding = useAppStore((s) => s.focusBuildingByCode);
  const focusEvent = useAppStore((s) => s.focusEventById);
  const { t } = useTranslation();
  /**
   * The venue row is gated on the COORDINATE, not on the name.
   *
   * A society that drops the pin by hand ("nebo vybrat ručně na mapě") saves a
   * coordinate and no location name — Photon named the searched venues, and
   * nothing names this one. The card used to require the name before it drew
   * anything at all, so those events showed no venue row whatsoever: a pin on
   * reIS's own map and no way to hand it to Maps. The student had to eyeball
   * the map and guess where to walk.
   *
   * The coordinate is what makes a venue openable, so the coordinate is what
   * decides whether the link exists; the name only decides what it is called.
   * Fixed here rather than in the composer because every hand-dropped event
   * already published carries `location: null` — a write-side default would
   * need a backfill to reach them.
   */
  const venueName = event.location?.trim() ? event.location.trim() : null;
  // A whole campus building, no hall: shown on reIS's map like a room, never
  // handed to a maps app, though the row also carries its coordinate.
  const building = eventBuilding(event);

  return event.roomCode ? (
    <button
      className={VENUE_LINK}
      onClick={() => {
        onShowMap?.();
        focusRoom(event.roomCode!);
      }}
    >
      <MapPin size={13} className="shrink-0" /> {roomCodeToName(event.roomCode, INDEX)}
    </button>
  ) : building ? (
    <button
      className={VENUE_LINK}
      onClick={() => {
        onShowMap?.();
        focusBuilding(building.code);
      }}
    >
      <MapPin size={13} className="shrink-0" /> {building.label}
    </button>
  ) : event.coord && onShowMap ? (
    // Over the calendar: the name shows the pin on reIS's map, as a room does.
    // Nothing here leaves for Maps; that is the map card's button.
    <button
      className={VENUE_LINK}
      onClick={() => {
        focusEvent(event.id, { fly: true });
        onShowMap();
      }}
    >
      <MapPin size={13} className="shrink-0" /> {venueName ?? t('map.openInMaps')}
    </button>
  ) : event.coord ? (
    // On the map's own card, beside the pin: the name is only a name, and one
    // explicit button hands the place to a maps app.
    <>
      {venueName && (
        <div className="flex items-center gap-1.5 text-sm font-bold text-base-content">
          <MapPin size={13} className="shrink-0 text-[var(--tone-primary)]" /> {venueName}
        </div>
      )}
      <div className="pt-1.5">
        <EventVenueNavLink
          coord={event.coord}
          venueName={venueName ?? ''}
          className="btn btn-outline btn-sm btn-block gap-1.5"
        >
          {/* Navigation, not ExternalLink: the ↗ means "a web page", and this
              starts a journey. */}
          <Navigation size={14} className="shrink-0" aria-hidden /> {t('map.openInMaps')}
        </EventVenueNavLink>
      </div>
    </>
  ) : venueName ? (
    // A name and nothing to open it with. Not reachable from the
    // composer (it will not publish without a coordinate) but rows
    // predating that rule exist.
    <div className="flex items-center gap-1.5 text-sm text-base-content/70">
      <MapPin size={13} className="shrink-0" /> {venueName}
    </div>
  ) : // Nothing for a place not announced yet (venueKind 'tba'): the card's
  // Instagram button is where it will be, and "Místo upřesní …" only said
  // that nobody knows.
  null;
}
