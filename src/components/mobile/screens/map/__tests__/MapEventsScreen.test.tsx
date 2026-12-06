import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { MapSheet } from '../MapSheet';
import { MapEventsButton, MapEventsScreen } from '../MapEventsScreen';
import { useAppStore } from '../../../../../store/useAppStore';
import { localTodayIso } from '../../../../CampusMap/eventWindow';
import type { MapEvent } from '../../../../../types/events';

/**
 * RE-002: on a phone the events are a page of their own behind "Akce" over
 * the map, not a sheet dragged up over it. Any event focus (a pin, a row, a
 * Novinky or calendar tap) opens that page on the event; Back leads to the
 * overview; anything else picked steps the page aside so the map can show it.
 */
function inDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return localTodayIso(d);
}

const CITY_GAME: MapEvent = {
  id: 'evt-city',
  title: 'City Game (bring a pen)',
  url: '',
  date: inDays(2),
  endDate: null,
  time: '23:00',
  location: null,
  imageUrl: null,
  organizerKey: 'mendelu',
  societyId: 'esn',
  coord: [16.6083, 49.1981],
  roomCode: null,
  venueKind: 'offcampus',
  category: 'party',
  subscribersOnly: false,
};
const KVIZ: MapEvent = { ...CITY_GAME, id: 'evt-kviz', title: 'Kvíz v Klubu', date: inDays(1) };
// Past the 7 days: in the list, not in the badge.
const LATER: MapEvent = { ...CITY_GAME, id: 'evt-later', title: 'Ples', date: inDays(20) };

const renderMap = () =>
  render(
    <>
      <MapEventsButton />
      <MapSheet />
      <MapEventsScreen />
    </>
  );

beforeEach(() => {
  useAppStore.getState().clearRoute();
  useAppStore.getState().suggestRoute(null);
  useAppStore.setState({
    language: 'cz',
    mapSheetState: 'peek',
    mapEvents: [CITY_GAME, KVIZ, LATER],
    mapEventsLoaded: true,
    mapSelection: null,
    mapEventsOpen: false,
    mapCardReturn: null,
  } as never);
});

describe('the Akce button over the phone map', () => {
  it('counts the events of the next 7 days', () => {
    renderMap();
    const button = screen.getByTestId('map-events-button');
    expect(button).toHaveAccessibleName('Akce, 2 tento týden');
    expect(button).toHaveTextContent('2');
  });

  it('shows no count when nothing is on this week', () => {
    useAppStore.setState({ mapEvents: [LATER] } as never);
    renderMap();
    expect(screen.getByTestId('map-events-button')).toHaveTextContent(/^Akce$/);
  });

  it('opens the overview, Nejbližší first, and closes it again', () => {
    renderMap();
    fireEvent.click(screen.getByTestId('map-events-button'));
    expect(screen.getByRole('heading', { name: 'Akce' })).toBeInTheDocument();
    expect(screen.getByTestId('next-event-card')).toHaveTextContent('Kvíz v Klubu');
    expect(screen.getByText('City Game (bring a pen)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Zavřít akce' }));
    expect(screen.queryByTestId('map-events-screen')).not.toBeInTheDocument();
  });
});

describe('an event on the phone', () => {
  it('opens full screen from a list or notification tap, leaving the sheet alone', () => {
    renderMap();
    act(() => useAppStore.getState().focusEventById('evt-city', { fly: true }));

    expect(screen.getByRole('heading', { name: 'City Game (bring a pen)' })).toBeInTheDocument();
    expect(useAppStore.getState().mapSheetState).toBe('peek');
    expect(screen.queryByTestId('map-sheet')).not.toBeInTheDocument();
  });

  it('opens from a row of the overview, and Back returns to the overview', () => {
    renderMap();
    fireEvent.click(screen.getByTestId('map-events-button'));
    fireEvent.click(screen.getByText('City Game (bring a pen)'));
    expect(screen.getByRole('heading', { name: 'City Game (bring a pen)' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Zpět na akce/ }));
    expect(useAppStore.getState().mapSelection).toBeNull();
    expect(screen.getByTestId('next-event-card')).toBeInTheDocument();
  });

  // A room picked from the event's venue line is something to look at ON the
  // map: the page must not stay over it.
  it('steps aside when a room is picked from it', () => {
    renderMap();
    fireEvent.click(screen.getByTestId('map-events-button'));
    act(() => useAppStore.getState().focusRoomByCode('T18'));
    expect(screen.queryByTestId('map-events-screen')).not.toBeInTheDocument();
    expect(useAppStore.getState().mapEventsOpen).toBe(false);
  });

  // Elijah: a room on campus closes the page and shows it on the map; a
  // place off campus keeps the navigation link from RE-005.
  it('shows a room on campus on the map, from the venue line', () => {
    useAppStore.setState({
      mapEvents: [{ ...CITY_GAME, roomCode: 'Q01', venueKind: 'campus', location: null }],
    } as never);
    renderMap();
    act(() => useAppStore.getState().focusEventById('evt-city', {}));
    fireEvent.click(screen.getByRole('button', { name: /Q01/ }));
    expect(screen.queryByTestId('map-events-screen')).not.toBeInTheDocument();
    expect(useAppStore.getState().mapSelection?.kind).not.toBe('event');
  });

  it('keeps navigation for a place off campus', () => {
    useAppStore.setState({ mapEvents: [{ ...CITY_GAME, location: 'Kluziště Vodova' }] } as never);
    renderMap();
    act(() => useAppStore.getState().focusEventById('evt-city', {}));
    const venue = screen.getByText('Kluziště Vodova').closest('a')!;
    expect(venue.getAttribute('href')).toMatch(/google\.com\/maps|maps/);
  });
});
