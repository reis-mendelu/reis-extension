import type { AppSlice, MapSlice } from '../types';
import type {
  BuildingsMeta,
  RoomIndexEntry,
  PoiFeature,
  MapSelection,
  Landmark,
  RemotePlace,
} from '../../types/campusMap';
import type { MapEvent } from '../../types/events';
import buildingsJson from '../../data/map/buildings.json';
import roomsIndexJson from '../../data/map/rooms-index.json';
import poisJson from '../../data/map/pois.json';
import landmarksJson from '../../data/map/landmarks.json';
import remotePlacesJson from '../../data/map/remotePlaces.json';
import {
  searchPlaces,
  polygonCentroid,
  remotePlaceCenter,
  roomCodeToCoord,
} from '../../components/CampusMap/mapHelpers';
import { fetchMapEvents, toMapEvent } from '../../api/mapEvents';
import { logError } from '../../utils/reportError';
import { trackFeatureSignal } from '../../api/featureUsage';
import { createBuildingGeometryActions } from './buildingGeometryActions';
import { lookupRoomEntry, isNonPhysicalRoom } from '../../utils/rooms/lookupRoom';
import { lookupRoomPlace, type RoomPlaceEntry } from '../../utils/rooms/lookupRoomPlace';
import { placedRooms } from '../../utils/rooms/placedRooms';
import isRoomPlacesJson from '../../data/map/isRoomPlaces.json';
import { focusRoomPlace } from './focusRoomPlace';
import { buildingSharingOutline } from '../../components/CampusMap/landmarkBuilding';
import { weekSections } from '../../components/CampusMap/eventHelpers';
import { campusBuilding, eventBuilding } from '../../components/CampusMap/eventBuilding';

const META = buildingsJson as BuildingsMeta;
const INDEX = roomsIndexJson as RoomIndexEntry[];
const POIS = (poisJson as unknown as { features: PoiFeature[] }).features;
const LANDMARKS = (landmarksJson as { landmarks: Landmark[] }).landmarks;
const REMOTE = (remotePlacesJson as { places: RemotePlace[] }).places;
// Rooms with no floor plan that search can still fly to (D05 → building D).
const PLACED = placedRooms(isRoomPlacesJson as RoomPlaceEntry[], INDEX, [
  ...POIS.map((f) => f.properties.name),
  ...LANDMARKS.map((l) => l.name),
]);

const buildingById = (id: number) => META.buildings.find((b) => b.id === id) ?? null;

// Campus events carry a room code but no coordinate; resolve it to the building
// centre so they can be pinned. A whole-building event pins on its building.
// Off-campus/online events keep their own coord (or none).
function locateEvent(e: MapEvent): MapEvent {
  if (e.coord || e.venueKind !== 'campus') return e;
  if (e.roomCode) return { ...e, coord: roomCodeToCoord(e.roomCode, INDEX, META) };
  const building = eventBuilding(e);
  return building ? { ...e, coord: building.coord } : e;
}

// Which reloadMapEvents call is the latest. Boot, resume and a post-publish
// reload can overlap; only the last one started may write, so an older, slower
// response can neither overwrite a newer list nor stamp it as fresh.
let mapEventsGeneration = 0;

/** Where the composer's draft pin starts for a post: nowhere for a notice
 *  (Novinky only), even one an old console gave a place. */
const placeOf = (ev: MapEvent | null | undefined): [number, number] | null =>
  ev?.kind === 'notice' ? null : (ev?.coord ?? null);

export const createMapSlice: AppSlice<MapSlice> = (set, get, api) => ({
  // Loading a building's floor plan lives next door, so this file does not
  // carry that responsibility too — see buildingGeometryActions.ts.
  ...createBuildingGeometryActions(set, get, api),

  activeBuildingId: null,
  activeFloorId: null,
  mapSelection: null,
  mapRoomTints: {},
  setMapRoomTints: (mapRoomTints) => set({ mapRoomTints }),
  roomsByBuilding: {},
  buildingModels: {},
  mapTilt: { phase: 'flat', view: null },
  setMapTilt: (mapTilt) => set({ mapTilt }),
  mapLoadingBuilding: null,
  mapSearchQuery: '',
  mapSearchResults: [],
  mapFocusRequest: 0,
  mapEvents: [],
  mapEventsLoaded: false,
  mapEventsFetchedAt: null,
  mapLaterExpanded: false,
  toggleMapLater: () => set((s) => ({ mapLaterExpanded: !s.mapLaterExpanded })),
  mapPanelTab: 'events',
  societyMapEvents: [],
  placingEvent: false,
  draftCoord: null,
  draftFocusRequest: 0,
  mapFocusTarget: 'campus',
  composerOpen: false,
  editEventId: null,
  duplicateEventId: null,

  setMapBuilding: (id) => {
    const b = buildingById(id);
    if (!b) return;
    set({
      activeBuildingId: id,
      activeFloorId: b.defaultFloorId ?? b.floors[0]?.id ?? null,
      mapSelection: null,
    });
    void get().loadMapBuilding(id);
  },

  exitToCampus: () =>
    set({
      activeBuildingId: null,
      activeFloorId: null,
      mapSelection: null,
    }),

  clearMapSelection: () => set({ mapSelection: null }),

  setMapFloor: (floorId) => set({ activeFloorId: floorId, mapSelection: null }),

  // Tapping a room by hand retires the timetable's offer. The "Najdi cestu"
  // chip is pinned to the room a LESSON sent the student to; left alive, it
  // followed the selection onto whatever room they tapped next and still
  // routed to the lecture's building — an offer about one room, sitting on
  // another.
  selectMapRoom: (room) => set({ mapSelection: { kind: 'room', room }, routeSuggestion: null }),
  selectMapLibrary: (featureId) =>
    set({
      mapSelection: featureId === undefined ? { kind: 'library' } : { kind: 'library', featureId },
      routeSuggestion: null,
    }),
  selectMapPoi: (poi, coord) => set({ mapSelection: { kind: 'poi', poi, coord } }),

  setMapSearchQuery: (q) =>
    set({
      mapSearchQuery: q,
      mapSearchResults: searchPlaces(q, INDEX, POIS, LANDMARKS, PLACED, get().venuePins),
    }),

  focusRoomByCode: (code, opts) => {
    const entry = lookupRoomEntry(code, INDEX);
    if (!entry) {
      // A lesson's room the map has no floor plan for: the miss rate students
      // actually hit (spec 2026-12-10). Only from a lesson, since the map's own
      // search lands here too, and never for an online room, which has no place.
      if (opts?.from === 'lesson' && !isNonPhysicalRoom(code))
        void trackFeatureSignal('map_room_not_on_plan');
      // No floor plan, but a building or campus the map can show (T18 → T).
      const place = lookupRoomPlace(code);
      if (place) {
        focusRoomPlace(place, get(), (forRoom) =>
          set((st) =>
            st.mapSelection?.kind === 'poi' ? { mapSelection: { ...st.mapSelection, forRoom } } : {}
          )
        );
        return;
      }
      // A lesson held online has no place to fly to; that is the timetable
      // being honest, not a lookup we got wrong, so it is not worth a log line.
      if (!isNonPhysicalRoom(code)) {
        logError('MapSlice.focusRoomByCode', new Error(`unknown room ${code}`));
      }
      return;
    }
    const b = buildingById(entry.buildingId);
    set({
      activeBuildingId: entry.buildingId,
      activeFloorId: entry.floorId,
      mapSelection: { kind: 'roomRef', entry } as MapSelection,
      mapFocusRequest: get().mapFocusRequest + 1,
      mapFocusTarget: 'campus' as const,
    });
    if (b) void get().loadMapBuilding(entry.buildingId);
  },

  focusPoiById: (id) => {
    const f = POIS.find((p) => p.properties.id === id);
    if (!f) {
      logError('MapSlice.focusPoiById', new Error(`unknown poi ${id}`));
      return;
    }
    set({
      activeBuildingId: null,
      activeFloorId: null,
      mapSelection: { kind: 'poi', poi: f.properties, coord: f.geometry.coordinates },
      mapFocusRequest: get().mapFocusRequest + 1,
      mapFocusTarget: 'campus' as const,
    });
  },

  focusLandmarkById: (id) => {
    const l = LANDMARKS.find((x) => x.id === id);
    if (!l) {
      logError('MapSlice.focusLandmarkById', new Error(`unknown landmark ${id}`));
      return;
    }
    // FRRMS is budova Z, which has a floor plan: open it. Kolej Akademie shares
    // the outline but is the dormitory, so it keeps its own card.
    const building = l.type === 'building' ? buildingSharingOutline(l, META.buildings) : undefined;
    if (building) {
      get().setMapBuilding(building.id);
      return;
    }
    const coord = polygonCentroid(l.outline.coordinates[0]!); // safe: GeoJSON Polygon always has >=1 ring
    set({
      activeBuildingId: null,
      activeFloorId: null,
      mapSelection: {
        kind: 'poi',
        poi: { id: l.id, name: l.name, type: l.type, url: l.url, phone: l.phone, email: l.email },
        coord,
      },
      mapFocusRequest: get().mapFocusRequest + 1,
      mapFocusTarget: 'campus' as const,
    });
  },

  focusRemotePlaceById: (id) => {
    const p = REMOTE.find((x) => x.id === id);
    if (!p) {
      logError('MapSlice.focusRemotePlaceById', new Error(`unknown remote place ${id}`));
      return;
    }
    // Reuse the poi selection kind: the overview effect flies to the footprint
    // centre and DetailPanel renders name (title) / address (type slot) /
    // website (url).
    const coord = remotePlaceCenter(p);
    set({
      activeBuildingId: null,
      activeFloorId: null,
      mapSelection: {
        kind: 'poi',
        poi: {
          id: p.id,
          name: p.name,
          type: p.address ?? '',
          url: p.url,
          phone: null,
          email: null,
        },
        coord,
      },
      mapFocusRequest: get().mapFocusRequest + 1,
      mapFocusTarget: 'campus' as const,
    });
  },

  focusCampus: () =>
    set({
      activeBuildingId: null,
      activeFloorId: null,
      mapSelection: null,
      mapFocusRequest: get().mapFocusRequest + 1,
      mapFocusTarget: 'campus' as const,
    }),

  focusBuildingByCode: (code) => {
    const b = campusBuilding(code);
    if (!b) {
      logError('MapSlice.focusBuildingByCode', new Error(`unknown building ${code}`));
      return;
    }
    set({
      activeBuildingId: null,
      activeFloorId: null,
      mapSelection: {
        kind: 'poi',
        poi: { id: -1, name: b.label, type: '', url: null, phone: null, email: null },
        coord: b.coord,
        buildingId: b.id,
      },
      mapFocusRequest: get().mapFocusRequest + 1,
      mapFocusTarget: 'campus' as const,
    });
  },

  focusPoint: (name, coord) =>
    set({
      activeBuildingId: null,
      activeFloorId: null,
      mapSelection: {
        kind: 'poi',
        poi: { id: -1, name, type: '', url: null, phone: null, email: null },
        coord,
      },
      mapFocusRequest: get().mapFocusRequest + 1,
      mapFocusTarget: 'campus' as const,
    }),

  mapPanelCollapsed: false,
  setMapPanelTab: (tab) => set({ mapPanelTab: tab }),
  toggleMapPanelCollapsed: () => set((st) => ({ mapPanelCollapsed: !st.mapPanelCollapsed })),

  refreshSocietyMapEvents: () => {
    const rows = get().societyPosts;
    set({ societyMapEvents: rows.map((r) => locateEvent(toMapEvent(r, get().societies))) });
  },

  beginPlacing: () =>
    set({
      placingEvent: true,
      mapSelection: null,
      activeBuildingId: null,
      activeFloorId: null,
      mapFocusRequest: get().mapFocusRequest + 1,
      mapFocusTarget: 'campus' as const,
    }),
  cancelPlacing: () => set({ placingEvent: false }),
  placeDraftCoord: (coord) => set({ draftCoord: coord, placingEvent: false }),
  clearDraftCoord: () => set({ draftCoord: null }),

  // Two counters, on purpose, because two different things have to happen.
  //
  // `mapFocusRequest` is the one MapCanvas's draw effect consumes, and moving
  // the camera through it is what makes this work at all. The first version
  // used a separate hook that called setView on the Leaflet instance itself,
  // and lost a race that is invisible from the calling side: MapCanvas's draw
  // effect ends by fitting the whole campus on mount, and it runs AFTER the
  // setMapInstance subscriber that fired the setView. The pin appeared and the
  // camera stayed on the campus overview. One owner of the camera, not two.
  //
  // `draftFocusRequest` is for the phone's console shell, which has to bring
  // the map TAB forward — a camera move behind a hidden pane is invisible.
  //
  // Clearing the selection matters: MapCanvas's camera chain checks poi and
  // event before anything else, so a live selection would claim the move.
  // Leaving floor view matters for the same reason the pin does — pins are
  // only drawn in the campus overview.
  previewDraftOnMap: () =>
    set({
      draftFocusRequest: get().draftFocusRequest + 1,
      mapFocusRequest: get().mapFocusRequest + 1,
      mapFocusTarget: 'draft' as const,
      mapSelection: null,
      activeBuildingId: null,
      activeFloorId: null,
    }),

  openComposer: (editId) => {
    const ev = editId ? get().societyMapEvents.find((e) => e.id === editId) : null;
    set({
      composerOpen: true,
      editEventId: editId ?? null,
      duplicateEventId: null,
      draftCoord: placeOf(ev),
    });
  },
  duplicateEvent: (id) => {
    const ev = get().societyMapEvents.find((e) => e.id === id);
    set({
      composerOpen: true,
      editEventId: null,
      duplicateEventId: id,
      draftCoord: placeOf(ev),
    });
  },
  closeComposer: () =>
    set({
      composerOpen: false,
      editEventId: null,
      duplicateEventId: null,
      placingEvent: false,
      draftCoord: null,
      // The draft is gone, so the camera has nothing to point at any more.
      mapFocusTarget: 'campus',
    }),

  loadMapEvents: async () => {
    if (get().mapEventsLoaded) return; // boot-time load: once is enough
    await get().reloadMapEvents();
  },

  // Refetch the public feed unconditionally. The load-once guard in
  // loadMapEvents means the boot snapshot never refreshes on its own, so a
  // society publishing/deleting an event would otherwise not surface on the
  // public map/"Akce" tab until a full reload — call this after those mutations.
  reloadMapEvents: async () => {
    const mine = ++mapEventsGeneration;
    try {
      // The catalog is refetched beside every events load, in parallel, so an
      // event can never be newer than the catalog that names its society. The
      // mapping uses whatever catalog is in hand; display resolves reactively.
      // Society pins ride along: same map, same refresh, their own list.
      void get().loadSocietyPins();
      const [events] = await Promise.all([fetchMapEvents(get().societies), get().loadSocieties()]);
      // A failed fetch keeps whatever is on screen: wiping it would show "no
      // events" on every network blip, and the resume refresh makes blips common.
      if (events === null || mine !== mapEventsGeneration) return;
      set({
        mapEvents: events.map(locateEvent),
        mapEventsLoaded: true,
        mapEventsFetchedAt: Date.now(),
      });
    } catch (err) {
      logError('MapSlice.reloadMapEvents', err);
    }
  },

  // For a long-lived Capacitor process: the boot snapshot never refreshes on its
  // own, so resume calls this. The gap stops a quick tab-away-and-back from
  // refetching every time.
  refreshMapEventsIfStale: async (minGapMs) => {
    const at = get().mapEventsFetchedAt;
    if (at !== null && Date.now() - at < minGapMs) return;
    await get().reloadMapEvents();
  },

  focusEventById: (id, opts) => {
    const pool = get().adminConsoleOpen ? get().societyMapEvents : get().mapEvents;
    const event = pool.find((e) => e.id === id);
    if (!event) {
      logError('MapSlice.focusEventById', new Error(`unknown event ${id}`));
      return;
    }
    // A PIN click (no opts) never moves the camera — you're already looking at the
    // pin, so we just open the detail panel and highlight it. Leaving
    // activeBuildingId at null and not bumping mapFocusRequest keeps the redraw
    // effect from re-running in the overview, so the screen stays put.
    // A LIST click passes { fly: true }: for an on-campus event we bump
    // mapFocusRequest so the canvas flies to its coordinate; off-campus events
    // have no coord, so they only open the panel wherever the map already is.
    const fly = opts?.fly === true && !!event.coord;
    // A pin tapped INSIDE an open building selects in place: leaving would
    // re-run the canvas draw, whose event branch zooms out to the event.
    set({
      ...(opts?.keepBuilding ? {} : { activeBuildingId: null, activeFloorId: null }),
      mapSelection: { kind: 'event', event },
      ...(fly
        ? { mapFocusRequest: get().mapFocusRequest + 1, mapFocusTarget: 'campus' as const }
        : {}),
      // A Novinky or calendar tap can select an event months out, which the
      // list files under the collapsed "Později". Open it by the stored toggle
      // (never close it), so the row shows and the header still toggles.
      // The bucket rule is weekSections' own, not a second copy of it.
      ...(weekSections([event])[0]?.key === 'later' ? { mapLaterExpanded: true } : {}),
    });
  },
});
