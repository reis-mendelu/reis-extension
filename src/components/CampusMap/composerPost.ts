import type { PostInput } from '../../api/societyPosts';
import type { EventCategory, MapEvent, PostKind } from '../../types/events';
import type { RoomIndexEntry } from '../../types/campusMap';
import { eventEmojiCode } from '../../data/eventEmoji';
import { roomCodeToName } from './mapHelpers';
import { eventBuilding } from './eventBuilding';

/** A picked hall, or a whole building (`building`: `code` is its letter, 'Q'). */
export type Room = { code: string; name: string; coord: [number, number]; building?: boolean };

/**
 * The composer's initial room, derived from the event being edited or
 * duplicated. Only a campus event with both a room code and a coordinate
 * counts — anything else (offcampus, tba, or a legacy row missing one of the
 * two) starts with no room picked.
 */
export function initialRoom(source: MapEvent | null, index: RoomIndexEntry[]): Room | null {
  const building = source ? eventBuilding(source) : null;
  if (building) {
    return {
      code: building.code,
      name: source?.location?.trim() || building.label,
      coord: source?.coord ?? building.coord,
      building: true,
    };
  }
  if (source?.venueKind !== 'campus' || !source.roomCode || !source.coord) return null;
  return {
    code: source.roomCode,
    // roomCode is the IS-internal code ("BA39N1009"); show the hall name.
    name: source.location ?? roomCodeToName(source.roomCode, index),
    coord: source.coord,
  };
}

/**
 * The composer's initial off-campus place name: a display name from the
 * place search, or null for a pin dropped by hand or a tba event.
 */
export function initialPlaceName(source: MapEvent | null): string | null {
  return source && source.venueKind !== 'campus' ? (source.location ?? null) : null;
}

/** What the composer starts as: the edited or duplicated post's kind, else an event. */
export function initialKind(source: MapEvent | null): PostKind {
  return source?.kind === 'notice' ? 'notice' : 'event';
}

/**
 * The columns an edit writes — exactly the fields the composer shows, and no
 * others. `toRow` (societyPosts) is the create-side mapping and stamps the
 * ownership columns; an edit must not. The composer now has an end-date
 * field, so the patch writes it — but it still never writes `visible_from`,
 * which the composer has no field for: writing it would null a value the
 * society never saw.
 */
export function toPatch(
  input: PostInput,
  sourceKind: PostKind = 'event',
  sourceBuilding: string | null = null
) {
  return {
    title: input.title,
    body: input.body,
    category: input.category,
    emoji: input.emoji ?? null,
    date: input.date,
    end_date: input.endDate ?? null,
    time: input.time ?? null,
    venue_kind: input.venueKind,
    room_code: input.roomCode ?? null,
    // Written when a building is involved, either way round: set, or cleared
    // when the event moves to a room or into town. Otherwise left out, so an
    // edit works against a database without the column.
    ...(input.buildingCode || sourceBuilding ? { building_code: input.buildingCode ?? null } : {}),
    coord_lng: input.coordLng ?? null,
    coord_lat: input.coordLat ?? null,
    location: input.location ?? null,
    url: input.url ?? null,
    // Editable, so it has to be in the patch. Left out, an audience change
    // saved cleanly and kept the old value in the database while the form
    // showed the society its new choice.
    subscribers_only: input.subscribersOnly ?? false,
    // Written whenever a notice is involved, either way round. An event that
    // stays one leaves it out, as an old console's patch does, so editing one
    // works against a database the migration has not reached yet.
    ...(input.kind === 'notice' || sourceKind === 'notice'
      ? { kind: input.kind ?? ('event' as const) }
      : {}),
  };
}

/**
 * The emoji of the society's latest-dated event: what a new one starts on,
 * since most societies run one kind of thing (Deskovky, a quiz night). Its
 * category's emoji when that event has none; null for a first event.
 */
export function latestEmoji(
  posts: ReadonlyArray<{ date: string; category: string; emoji?: string | null }>
): string | null {
  const latest = posts.reduce<(typeof posts)[number] | null>(
    (best, p) => (!best || p.date > best.date ? p : best),
    null
  );
  return latest
    ? eventEmojiCode({ emoji: latest.emoji, category: latest.category as EventCategory })
    : null;
}
