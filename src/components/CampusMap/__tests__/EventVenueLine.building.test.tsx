import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { EventVenueLine } from '../EventVenueLine';
import { campusBuilding } from '../eventBuilding';
import type { MapEvent } from '../../../types/events';

const Q = campusBuilding('Q')!;
const ev: MapEvent = {
  id: 'pdv',
  title: 'Pro Dobro Vánoc',
  url: '',
  date: '2026-12-08',
  endDate: null,
  time: '10:00',
  location: 'Budova Q',
  imageUrl: null,
  organizerKey: 'pef',
  societyId: 'supef',
  coord: Q.coord,
  roomCode: null,
  buildingCode: 'Q',
  venueKind: 'campus',
  category: 'social',
};

beforeEach(() =>
  useAppStore.setState({ mapSelection: null, activeBuildingId: null, language: 'cz' })
);

// Three kinds of venue, three taps (Elijah, 6 December 2026): a room and a
// whole building are shown on reIS's own map, a place in town opens navigation.
describe('the venue line of an event card', () => {
  it('a whole building reads "Budova Q", like a room, and highlights it on the map', () => {
    render(<EventVenueLine event={ev} />);
    const button = screen.getByRole('button', { name: /Budova Q/ });
    expect(screen.queryByRole('link')).toBeNull();
    fireEvent.click(button);
    const sel = useAppStore.getState().mapSelection;
    expect(sel).toMatchObject({ kind: 'poi', buildingId: Q.id, poi: { name: 'Budova Q' } });
    expect(useAppStore.getState().activeBuildingId).toBeNull();
  });

  it('a room flies to the room', () => {
    render(<EventVenueLine event={{ ...ev, roomCode: 'BA39N1009', buildingCode: null }} />);
    fireEvent.click(screen.getByRole('button', { name: /Q01/ }));
    expect(useAppStore.getState().mapSelection?.kind).toBe('roomRef');
  });

  it('a place in town opens navigation, even with a stale building code', () => {
    render(<EventVenueLine event={{ ...ev, venueKind: 'offcampus', location: 'Bar' }} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('link', { name: /Otevřít v mapách/ }).getAttribute('href')).toContain(
      'google.com/maps'
    );
  });

  it('a building the map does not know falls back to its pin', () => {
    render(<EventVenueLine event={{ ...ev, buildingCode: 'W' }} />);
    expect(screen.getByText(/Budova Q/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Otevřít v mapách/ })).toBeTruthy();
  });
});

describe('the card of a whole building, beside the map', () => {
  it('offers its floor plans instead of saying it has none', async () => {
    const { DetailPanel } = await import('../DetailPanel');
    useAppStore.getState().focusBuildingByCode('Q');
    render(<DetailPanel />);
    expect(screen.queryByText(/Žádný plán podlaží/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Otevřít plány podlaží/ }));
    expect(useAppStore.getState().activeBuildingId).toBe(Q.id);
  });
});
