import { describe, it, expect, vi } from 'vitest';
import { buildPostInput } from '../composerRules';
import { initialRoom, toPatch } from '../composerPost';
import { campusBuilding } from '../eventBuilding';
import { outlineForSelection } from '../poiOutline';
import { toRow, type PostInput } from '../../../api/societyPosts';
import { toMapEvent } from '../../../api/mapEvents';
import { BUNDLED_SOCIETIES } from '../../../data/societies';
import type { MapEvent } from '../../../types/events';

vi.mock('../../../services/spolky/supabaseClient', () => ({ supabase: { from: vi.fn() } }));

const Q = campusBuilding('Q')!;
const draft = {
  title: 'Pro Dobro Vánoc',
  description: '',
  emoji: '1f381',
  fallbackCategory: 'social' as const,
  startEmoji: null,
  date: '2026-12-08',
  endDate: '',
  time: '10:00',
  room: null,
  coord: null,
  placeName: null,
  url: '',
  subscribersOnly: false,
};
const row = {
  id: 'pdv',
  association_id: 'supef',
  title: 'Pro Dobro Vánoc',
  category: 'social',
  date: '2026-12-08',
  end_date: null,
  time: '10:00',
  venue_kind: 'campus',
  room_code: null,
  building_code: 'Q',
  coord_lng: Q.coord[0],
  coord_lat: Q.coord[1],
  location: 'Budova Q',
  url: null,
};

// Elijah, 6 December 2026: a campus event in a whole building, no hall named.
describe('a whole building as the venue: what the composer writes', () => {
  it('a campus event with the building, its coordinate and its name', () => {
    const input = buildPostInput({
      ...draft,
      room: { code: 'Q', name: 'Budova Q', coord: Q.coord, building: true },
      coord: Q.coord,
    });
    expect(input).toMatchObject({
      venueKind: 'campus',
      roomCode: null,
      buildingCode: 'Q',
      coordLng: Q.coord[0],
      coordLat: Q.coord[1],
      // what a build without building_code shows: a named pin
      location: 'Budova Q',
    });
    expect(toRow(input, 'supef', 'u').building_code).toBe('Q');
  });

  it('a hall still writes its room and no building, and leaves the column out', () => {
    const input = buildPostInput({
      ...draft,
      room: { code: 'BA39N1009', coord: [16.61, 49.21] },
      coord: [16.61, 49.21],
    });
    expect(input).toMatchObject({ roomCode: 'BA39N1009', buildingCode: null, location: null });
    // so it still publishes against a database without the column
    expect('building_code' in toRow(input, 'supef', 'u')).toBe(false);
  });

  it('an edit clears the building when the event moves to a room, and only then writes it', () => {
    const toRoom: PostInput = { ...buildPostInput(draft), venueKind: 'campus', roomCode: 'Q01' };
    expect(toPatch(toRoom, 'event', 'Q')).toMatchObject({ building_code: null });
    expect('building_code' in toPatch(toRoom, 'event', null)).toBe(false);
  });

  it('an edited building event starts with the building picked', () => {
    const source = toMapEvent(row, BUNDLED_SOCIETIES);
    expect(initialRoom(source, [])).toEqual({
      code: 'Q',
      name: 'Budova Q',
      coord: Q.coord,
      building: true,
    });
  });
});

describe('a whole building as the venue: what the app reads', () => {
  it('maps building_code onto the event', () => {
    expect(toMapEvent(row, BUNDLED_SOCIETIES).buildingCode).toBe('Q');
    // a row from before the column
    const { building_code: _gone, ...old } = row;
    expect(toMapEvent(old, BUNDLED_SOCIETIES).buildingCode).toBeNull();
  });

  it('outlines the building on the overview, not inside a floor plan', () => {
    const sel = {
      kind: 'poi' as const,
      poi: { id: -1, name: 'Budova Q', type: '', url: null, phone: null, email: null },
      coord: Q.coord,
      buildingId: Q.id,
    };
    expect(outlineForSelection(sel, null)).toBe(Q.ring);
    expect(outlineForSelection(sel, Q.id)).toBeNull();
  });

  it('type check: buildingCode is optional on hand-built events', () => {
    const e: Pick<MapEvent, 'buildingCode'> = {};
    expect(e.buildingCode).toBeUndefined();
  });
});
