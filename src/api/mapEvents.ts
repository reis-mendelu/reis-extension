import type { MapEvent, EventCategory, Society, PostKind } from '../types/events';
import type { SocietyPin } from '../types/campusMap';
import { resolveSociety } from '../utils/societies/resolveSociety';
import { supabase } from '../services/spolky/supabaseClient';
import { SUPABASE_URL } from '../services/supabase/config';
import { logError } from '../utils/reportError';
import { isFinishedEvent, localTodayIso } from '../components/CampusMap/eventWindow';

interface SpolkyEventRow {
  id: string;
  association_id: string;
  title: string;
  category: string;
  emoji?: string | null;
  date: string;
  end_date: string | null;
  time: string | null;
  venue_kind: string;
  room_code: string | null;
  /** Absent until the 20261206130000 migration is applied. */
  building_code?: string | null;
  coord_lng: number | null;
  coord_lat: number | null;
  location: string | null;
  url: string | null;
  body?: string | null;
  subscribers_only?: boolean | null;
  created_at?: string | null;
  /** Absent before the column existed (and in an old console's view of it). */
  kind?: string | null;
  /** A path in the public event-posters bucket (RE-007); absent before the column existed. */
  image_path?: string | null;
}

export const EVENT_POSTER_BUCKET = 'event-posters';

/** The one place a poster may come from: reIS's own project, its own bucket. */
const POSTER_BASE = `${SUPABASE_URL}/storage/v1/object/public/${EVENT_POSTER_BUCKET}/`;

/**
 * A path in the public `event-posters` bucket, as a URL. Paths only, as for
 * venue photos: a full URL in the row would make the app load an image from a
 * host reIS does not disclose, so anything but a plain path reads as no poster.
 * Refused: a leading "/", "//" or "://" anywhere, a ".." climb, any character
 * outside [A-Za-z0-9/_.-] (the database's own check is the same), and a result
 * that would not sit under POSTER_BASE.
 */
export function eventPosterUrl(path: unknown): string | null {
  if (typeof path !== 'string' || path.length > 200) return null;
  if (path.startsWith('/') || path.includes('//') || path.includes('://')) return null;
  if (path.includes('..') || !/^[a-z0-9][a-z0-9/_.-]*$/i.test(path)) return null;
  const url = POSTER_BASE + path;
  return new URL(url).href.startsWith(POSTER_BASE) ? url : null;
}

/** Anything but an explicit 'notice' is an event: every row written before the
 *  column existed is one, and so is a value this build does not know. */
const postKind = (kind: string | null | undefined): PostKind =>
  kind === 'notice' ? 'notice' : 'event';

// Pure row -> MapEvent mapping, kept separate from the network call so it's
// directly unit-testable without hitting Supabase.
export function toMapEvent(row: SpolkyEventRow, societies: Record<string, Society>): MapEvent {
  const soc = resolveSociety(societies, row.association_id);
  const coord: [number, number] | null =
    row.coord_lng != null && row.coord_lat != null ? [row.coord_lng, row.coord_lat] : null;
  return {
    id: row.id,
    title: row.title,
    // '' on every row the old composer wrote, null on older ones: neither is
    // a description, so both read as none.
    description: row.body?.trim() || null,
    url: row.url ?? '',
    date: row.date,
    endDate: row.end_date,
    time: row.time,
    location: row.location,
    imageUrl: eventPosterUrl(row.image_path),
    // Unread for map events (the map's faculty filter is gone); display
    // resolves the society reactively through useSociety.
    organizerKey: soc.facultyKey,
    societyId: row.association_id,
    coord,
    roomCode: row.room_code,
    buildingCode: row.building_code ?? null,
    venueKind: row.venue_kind as MapEvent['venueKind'],
    category: row.category as EventCategory,
    // Absent before the column existed; none either way.
    emoji: row.emoji ?? null,
    // Null on a row written before the column existed, and on anything the
    // select happens not to return: open, which is what those rows have always
    // been. The audience rule (`canSee`) is the only thing that reads this.
    subscribersOnly: row.subscribers_only ?? false,
    createdAt: row.created_at ?? null,
    kind: postKind(row.kind),
  };
}

export async function fetchMapEvents(
  societies: Record<string, Society>
): Promise<MapEvent[] | null> {
  // Bounded on the server to events not over yet (a multi-day trip counts until
  // its end date), so a device no longer downloads every past row. No upper
  // bound: the catalog shows the whole semester; pins and Novinky apply their
  // own 14-day horizon (eventWindow.SOON_WINDOW_DAYS).
  const today = localTodayIso();
  const { data, error } = await supabase
    .from('spolky_events')
    .select('*')
    .or(`date.gte.${today},end_date.gte.${today}`)
    .order('date', { ascending: true });

  // null, not []: a failed request must not read as "nothing is on" — the slice
  // keeps the last list (the same rule fetchNotifications follows).
  if (error) {
    logError('Api.fetchMapEvents', error);
    return null;
  }

  return (
    (data ?? [])
      .map((row) => row as SpolkyEventRow)
      // A notice is Novinky-only. Dropped here, the one door the student map has,
      // so the Akce list, the pins and the peek band never see one.
      // On the device rather than `.eq('kind', …)` in the query: the filter then
      // works before the migration is applied and after, against any database.
      .filter((row) => postKind(row.kind) === 'event')
      .map((row) => toMapEvent(row, societies))
      // Local day; the server bound is UTC-agnostic but coarse.
      .filter((e) => !isFinishedEvent(e))
  );
}

interface MapPinRow {
  id: string;
  association_id: string;
  title: string;
  body: string | null;
  url: string | null;
  coord_lng: number;
  coord_lat: number;
}

/**
 * The society pins running now (`map_pins`; RLS returns only live rows), or
 * null when the answer is not known — the slice keeps what it had. Read here,
 * beside the events, because they share the map: but never merged into the
 * events, so nothing that lists events (Akce, Novinky) can carry a pin.
 */
export async function fetchSocietyPins(): Promise<SocietyPin[] | null> {
  const { data, error } = await supabase
    .from('map_pins')
    .select('id, association_id, title, body, url, coord_lng, coord_lat');
  if (error) {
    logError('Api.fetchSocietyPins', error);
    return null;
  }
  return ((data ?? []) as MapPinRow[]).map((r) => ({
    id: r.id,
    societyId: r.association_id,
    title: r.title,
    description: r.body?.trim() || null,
    url: r.url && /^https:\/\//.test(r.url) ? r.url : null,
    coord: [r.coord_lng, r.coord_lat],
  }));
}
