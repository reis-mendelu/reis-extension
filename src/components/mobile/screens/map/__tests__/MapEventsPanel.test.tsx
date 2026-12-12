import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { MapSheet } from '../MapSheet';
import { MapEventsButton } from '../MapEventsButton';
import { MapEventCard } from '../MapEventCard';
import { MapEventsPanel } from '../MapEventsPanel';
import { useAppStore } from '../../../../../store/useAppStore';
import { localTodayIso } from '../../../../CampusMap/eventWindow';
import type { MapEvent } from '../../../../../types/events';

/**
 * The phone's events over the map (Dominik, 9 December 2026): an event picked
 * on the map, in Novinky or the calendar is a card over the map that swipes to
 * the next; "Akce" opens a tall panel with the list, and a row opens the event
 * in that panel. Back steps out one level at a time and never jumps to the
 * list from a card. The map stays visible behind all of it.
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
      <MapEventCard />
      <MapEventsPanel />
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
    mapEventExpanded: false,
    mapCardReturn: null,
  } as never);
});

const selectedId = () => {
  const sel = useAppStore.getState().mapSelection;
  return sel?.kind === 'event' ? sel.event.id : null;
};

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

  it('opens the list in a panel over the map, Nejbližší first, and × closes it', () => {
    renderMap();
    fireEvent.click(screen.getByTestId('map-events-button'));
    expect(screen.getByRole('heading', { name: 'Akce' })).toBeInTheDocument();
    expect(screen.getByTestId('next-event-card')).toHaveTextContent('Kvíz v Klubu');
    expect(screen.getByText('City Game (bring a pen)')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Zavřít akce' }).at(-1)!);
    expect(screen.queryByTestId('map-events-panel')).not.toBeInTheDocument();
  });

  // Review on #874: with a card open, the button opened that event instead.
  it('opens the list even with an event card open', () => {
    renderMap();
    act(() => useAppStore.getState().focusEventById('evt-city', {}));
    fireEvent.click(screen.getByTestId('map-events-button'));
    expect(screen.getByRole('heading', { name: 'Akce' })).toBeInTheDocument();
    expect(selectedId()).toBeNull();
  });

  it('closes on a tap on the map above it', () => {
    renderMap();
    fireEvent.click(screen.getByTestId('map-events-button'));
    fireEvent.click(screen.getByTestId('map-events-scrim'));
    expect(useAppStore.getState().mapEventsOpen).toBe(false);
  });
});

describe('an event picked on the map', () => {
  it('is a card over the map, not a page, and leaves the sheet alone', () => {
    renderMap();
    act(() => useAppStore.getState().focusEventById('evt-city', { fly: true }));

    expect(screen.getByTestId('map-event-card')).toHaveTextContent('City Game (bring a pen)');
    expect(screen.queryByTestId('map-events-panel')).not.toBeInTheDocument();
    expect(useAppStore.getState().mapSheetState).toBe('peek');
    expect(screen.queryByTestId('map-sheet')).not.toBeInTheDocument();
  });

  it('says where it is in the list and that it swipes', () => {
    renderMap();
    act(() => useAppStore.getState().focusEventById('evt-city', {}));
    // Kvíz (tomorrow), City Game (in 2 days), Ples (in 20).
    expect(screen.getByTestId('map-event-card')).toHaveTextContent('2 / 3 · přejeď pro další');
  });

  it('opens whole in the panel when tapped, and Back returns to the card', () => {
    renderMap();
    act(() => useAppStore.getState().focusEventById('evt-city', {}));
    fireEvent.click(screen.getByRole('button', { name: 'Zobrazit celou akci' }));
    expect(screen.getByTestId('map-events-panel')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Mapa/ }));
    expect(screen.queryByTestId('map-events-panel')).not.toBeInTheDocument();
    expect(screen.getByTestId('map-event-card')).toBeInTheDocument();
    expect(selectedId()).toBe('evt-city');
  });
});

describe('an event opened from the list', () => {
  it('opens in the panel, and Back returns to the list, not to the map', () => {
    renderMap();
    fireEvent.click(screen.getByTestId('map-events-button'));
    fireEvent.click(screen.getByText('City Game (bring a pen)'));
    expect(screen.getByRole('heading', { name: 'City Game (bring a pen)' })).toBeInTheDocument();
    expect(screen.queryByTestId('map-event-card')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Zpět na akce/ }));
    expect(selectedId()).toBeNull();
    expect(screen.getByTestId('next-event-card')).toBeInTheDocument();
  });

  it('steps to the next event without going back to the list', () => {
    renderMap();
    fireEvent.click(screen.getByTestId('map-events-button'));
    fireEvent.click(screen.getByText('City Game (bring a pen)'));
    fireEvent.click(screen.getByRole('button', { name: 'Další akce: Ples' }));
    expect(selectedId()).toBe('evt-later');
    expect(useAppStore.getState().mapEventsOpen).toBe(true);
  });

  // A room picked from the event's venue line is something to look at ON the
  // map: the panel must not stay over it.
  it('steps aside when a room is picked', () => {
    renderMap();
    fireEvent.click(screen.getByTestId('map-events-button'));
    act(() => useAppStore.getState().focusRoomByCode('T18'));
    expect(screen.queryByTestId('map-events-panel')).not.toBeInTheDocument();
    expect(useAppStore.getState().mapEventsOpen).toBe(false);
  });
});

describe('the venue line', () => {
  // Elijah: a room on campus shows it on the map; a place off campus keeps
  // the navigation link from RE-005.
  it('shows a room on campus on the map', () => {
    useAppStore.setState({
      mapEvents: [{ ...CITY_GAME, roomCode: 'Q01', venueKind: 'campus', location: null }],
    } as never);
    renderMap();
    act(() => useAppStore.getState().focusEventById('evt-city', {}));
    fireEvent.click(screen.getByRole('button', { name: /Q01/ }));
    expect(screen.queryByTestId('map-event-card')).not.toBeInTheDocument();
    expect(useAppStore.getState().mapSelection?.kind).not.toBe('event');
  });

  it('keeps navigation for a place off campus', () => {
    useAppStore.setState({ mapEvents: [{ ...CITY_GAME, location: 'Kluziště Vodova' }] } as never);
    renderMap();
    act(() => useAppStore.getState().focusEventById('evt-city', {}));
    // The name is plain text; the "Otevřít v mapách" button goes to Maps.
    expect(screen.getByText('Kluziště Vodova').closest('a')).toBeNull();
    const nav = screen.getByRole('link', { name: /Otevřít v mapách/ });
    expect(nav.getAttribute('href')).toMatch(/google\.com\/maps|maps/);
  });
});
