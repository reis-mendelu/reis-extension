import { z } from 'zod';
import { adminAuthClient } from '@/services/admin/authClient';
import { logError } from '@/utils/reportError';
import { DEV_SOCIETY, devSocietyStore } from '@/utils/mock/devSociety';
import type { PostKind } from '@/types/events';

export type VenueKind = 'campus' | 'online' | 'offcampus' | 'tba';

export interface PostInput {
  title: string;
  body: string;
  category: string; // EventCategory value
  /** Twemoji code from src/data/eventEmoji; category is its fallback. */
  emoji?: string | null;
  date: string; // YYYY-MM-DD
  endDate?: string | null;
  time?: string | null;
  venueKind: VenueKind;
  roomCode?: string | null;
  /** A whole campus building, no hall ('Q'); with venueKind 'campus' and no room. */
  buildingCode?: string | null;
  coordLng?: number | null;
  coordLat?: number | null;
  location?: string | null;
  url?: string | null;
  visibleFrom?: string | null;
  /** Show only to students who follow this society. Defaults to false —
   *  everyone — so an event published without thinking about it reaches the
   *  whole map, exactly as every event did before the column existed. */
  subscribersOnly?: boolean;
  /** 'notice' = Novinky only, never on the map. Defaults to 'event'. */
  kind?: PostKind;
}

export interface SpolkyEventRow {
  id: string;
  association_id: string;
  title: string;
  body: string | null;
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
  created_by: string | null;
  visible_from: string | null;
  subscribers_only: boolean;
  /** Absent until the 20261017120000 migration is applied. */
  kind?: PostKind;
  /** Novinky rows that scrolled into view, once per device (markNotificationViewed). */
  view_count?: number;
  /** Taps on the Novinky row, every tap (useOpenNotification). */
  click_count?: number;
  /** Not a column: every map open summed over all days, merged in by listMyPosts
   *  from `society_event_map_views`. Absent until that migration is applied. */
  map_views?: number;
}

// Pure camelCase → snake_case mapping, unit-testable without the network.
export function toRow(input: PostInput, associationId: string, createdBy: string) {
  return {
    association_id: associationId,
    created_by: createdBy,
    title: input.title,
    body: input.body,
    category: input.category,
    emoji: input.emoji ?? null,
    date: input.date,
    end_date: input.endDate ?? null,
    time: input.time ?? null,
    venue_kind: input.venueKind,
    room_code: input.roomCode ?? null,
    // Only a whole-building event names its building, so every other event
    // still publishes against a database the 20261206130000 migration has not
    // reached (the same pattern as `kind` below).
    ...(input.buildingCode ? { building_code: input.buildingCode } : {}),
    coord_lng: input.coordLng ?? null,
    coord_lat: input.coordLat ?? null,
    location: input.location ?? null,
    url: input.url ?? null,
    visible_from: input.visibleFrom ?? null,
    subscribers_only: input.subscribersOnly ?? false,
    // Only a notice names its kind; an event is the column's default. So an
    // event still publishes against a database without the column (the
    // 20261017120000 migration), and only a notice needs it applied first.
    ...(input.kind === 'notice' ? { kind: 'notice' as const } : {}),
  };
}

export async function createPost(
  input: PostInput,
  associationId: string,
  createdBy: string
): Promise<{ id?: string; error?: string }> {
  if (DEV_SOCIETY) return devSocietyStore.create(input, associationId, createdBy);
  const { data, error } = await adminAuthClient
    .from('spolky_events')
    .insert(toRow(input, associationId, createdBy))
    .select('id')
    .single();
  if (error || !data) {
    logError('Admin.createPost', error);
    return { error: error?.message ?? 'unknown_error' };
  }
  return { id: (data as { id: string }).id };
}

export async function updatePost(
  id: string,
  // `kind` widened: an edit can turn a notice back into an event, which a new
  // row never needs to say.
  // `building_code` widened too: an edit clears it when the event moves to a room.
  patch: Partial<
    Omit<ReturnType<typeof toRow>, 'association_id' | 'created_by' | 'kind' | 'building_code'>
  > & {
    kind?: PostKind;
    building_code?: string | null;
  }
): Promise<{ error?: string }> {
  if (DEV_SOCIETY) return devSocietyStore.update(id, patch as Partial<SpolkyEventRow>);
  const { error } = await adminAuthClient.from('spolky_events').update(patch).eq('id', id);
  if (error) {
    logError('Admin.updatePost', error);
    return { error: error.message };
  }
  return {};
}

export async function deletePost(id: string): Promise<{ error?: string }> {
  if (DEV_SOCIETY) return devSocietyStore.delete(id);
  const { error } = await adminAuthClient.from('spolky_events').delete().eq('id', id);
  if (error) {
    logError('Admin.deletePost', error);
    return { error: error.message };
  }
  return {};
}

const MapViewsRows = z.array(z.object({ id: z.string(), map_views: z.number() }));

/**
 * Map opens per event id for one society, or null when they cannot be had: the
 * RPC is absent until its migration lands, and a figure is never worth failing
 * the list for. Not a table read — `event_map_views` has no read policy.
 */
async function fetchMapViews(associationId: string): Promise<Map<string, number> | null> {
  try {
    const { data, error } = await adminAuthClient.rpc('society_event_map_views', {
      p_association_id: associationId,
    });
    if (error) return null;
    const parsed = MapViewsRows.safeParse(data);
    return parsed.success ? new Map(parsed.data.map((r) => [r.id, r.map_views])) : null;
  } catch {
    return null;
  }
}

/** The society's own events, or null when the read failed — not [], which
 *  would read as "this society has no events" and wipe the list on a blip. */
export async function listMyPosts(associationId: string): Promise<SpolkyEventRow[] | null> {
  if (DEV_SOCIETY) return devSocietyStore.list(associationId);
  const { data, error } = await adminAuthClient
    .from('spolky_events')
    .select('*')
    .eq('association_id', associationId)
    .order('date', { ascending: true });
  if (error) {
    logError('Admin.listMyPosts', error);
    return null;
  }
  const rows = (data ?? []) as SpolkyEventRow[];
  const mapViews = await fetchMapViews(associationId);
  if (!mapViews) return rows;
  // An event the RPC did not name (published since) gets no figure, not 0.
  return rows.map((r) => (mapViews.has(r.id) ? { ...r, map_views: mapViews.get(r.id) } : r));
}
