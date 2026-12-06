import { describe, it, expect } from 'vitest';
import { campusBuilding, eventBuilding, searchCampusBuildings } from '../eventBuilding';

// A campus event can be in a whole building (spolky_events.building_code):
// "Pro Dobro Vánoc" is all over budova Q, in no one hall.
describe('campus buildings as a venue', () => {
  it('knows budova Q by its letter, with its label, centre and footprint', () => {
    const q = campusBuilding('q')!;
    expect(q.code).toBe('Q');
    expect(q.label).toBe('Budova Q');
    // [lng, lat]: Brno is about 16.6 E, 49.2 N
    expect(q.coord[0]).toBeGreaterThan(16);
    expect(q.coord[1]).toBeGreaterThan(49);
    expect(q.ring.length).toBeGreaterThan(3);
  });

  it('knows nothing of a letter the map has no building for', () => {
    expect(campusBuilding('W')).toBeNull();
    expect(campusBuilding(null)).toBeNull();
  });

  it('is the venue only of a campus event with no room', () => {
    expect(eventBuilding({ venueKind: 'campus', roomCode: null, buildingCode: 'Q' })?.code).toBe(
      'Q'
    );
    // a room is the more precise answer
    expect(
      eventBuilding({ venueKind: 'campus', roomCode: 'BA39N1009', buildingCode: 'Q' })
    ).toBeNull();
    // a stale code an old console left on an event it moved into town
    expect(eventBuilding({ venueKind: 'offcampus', roomCode: null, buildingCode: 'Q' })).toBeNull();
  });

  it('is found by its letter or the start of its label, never by a room code', () => {
    expect(searchCampusBuildings('Q').map((b) => b.code)).toEqual(['Q']);
    expect(searchCampusBuildings('budova q').map((b) => b.code)).toEqual(['Q']);
    expect(searchCampusBuildings('bud').length).toBeGreaterThan(5);
    expect(searchCampusBuildings('Q01')).toEqual([]);
    expect(searchCampusBuildings('  ')).toEqual([]);
  });
});
