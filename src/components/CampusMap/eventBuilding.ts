import buildingsJson from '../../data/map/buildings.json';
import type { BuildingsMeta } from '../../types/campusMap';
import type { MapEvent } from '../../types/events';

const META = buildingsJson as BuildingsMeta;

/** A campus building an event can be held in as a whole: budova Q, not Q01. */
export interface CampusBuilding {
  /** buildings.json's id, which the floor-plan code keys on. */
  id: number;
  /** Its letter, as spolky_events.building_code stores it ('Q'). */
  code: string;
  /** What a student reads: "Budova Q", "Budova Z (FRRMS)". */
  label: string;
  /** [lng, lat], the order an event's coord uses (buildings.json centres are [lat, lng]). */
  coord: [number, number];
  /** The footprint, [lng, lat] pairs: what the map highlights. */
  ring: number[][];
}

function toCampusBuilding(b: BuildingsMeta['buildings'][number]): CampusBuilding {
  return {
    id: b.id,
    code: b.name,
    label: b.description ?? b.name,
    coord: [b.center[1], b.center[0]],
    // safe: a GeoJSON Polygon always has an outer ring
    ring: b.outline.coordinates[0]!,
  };
}

/** Every building with a floor plan, the ones a society can pick as a whole. */
export const CAMPUS_BUILDINGS: readonly CampusBuilding[] = META.buildings.map(toCampusBuilding);

/** The building a code names ('Q', 'q'), or null for one the map does not know. */
export function campusBuilding(code: string | null | undefined): CampusBuilding | null {
  const c = code?.trim().toUpperCase();
  return (c && CAMPUS_BUILDINGS.find((b) => b.code === c)) || null;
}

/**
 * The building an event is held in as a whole, or null. Only a campus event
 * with no room: a room is the more precise answer, and an old console that
 * edited the event to a place in town can leave a stale building_code behind
 * (the migration deliberately does not forbid it).
 */
export function eventBuilding(
  e: Pick<MapEvent, 'venueKind' | 'roomCode' | 'buildingCode'>
): CampusBuilding | null {
  return e.venueKind === 'campus' && !e.roomCode ? campusBuilding(e.buildingCode) : null;
}

/** Lowercase, without diacritics or spaces: "Budova Q", "budovaq" and "q" meet. */
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

/**
 * The buildings a composer search names: its letter on its own ("Q"), or a
 * start of its label ("bud", "budova q"). A room code ("Q01") names none.
 */
export function searchCampusBuildings(query: string): CampusBuilding[] {
  const q = fold(query);
  if (!q) return [];
  return CAMPUS_BUILDINGS.filter((b) => fold(b.code) === q || fold(b.label).startsWith(q));
}
