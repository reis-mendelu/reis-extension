import { describe, it, expect, beforeEach, vi } from 'vitest';

// MapCanvas is a real Leaflet instance — happy-dom isn't a real browser and
// can't meaningfully exercise Leaflet's DOM/tile machinery (no layout, no
// tile network), and no other CampusMap test drives it directly either
// (there is no MapCanvas.test.tsx). Mocked to a stub so this test only
// asserts what MapScreen itself is responsible for: that MapCanvas mounts
// once and stays mounted, and that the sheet/tabs around it behave.
vi.mock('../../../CampusMap/MapCanvas', () => ({
  MapCanvas: () => <div data-testid="mock-map-canvas" />,
}));

// Mocked for the same reason as MapCanvas: it portals into a Leaflet pane that
// does not exist here, and it renders its own copy of each event's title, which
// collides with the sheet's copy in text queries.
vi.mock('../../../CampusMap/EventLayer', () => ({
  EventLayer: () => <div data-testid="mock-event-layer" />,
}));

// Counters are asserted, never sent.
vi.mock('../../../../api/featureUsage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../api/featureUsage')>()),
  trackFeatureSignal: vi.fn(),
  trackMapEventView: vi.fn(),
}));

import { render, screen, fireEvent, act } from '@testing-library/react';
import { trackFeatureSignal } from '../../../../api/featureUsage';
import { MapScreen } from '../MapScreen';
import { useAppStore } from '../../../../store/useAppStore';
import { __resetSafeBottomCache } from '../../../../hooks/ui/useSafeBottom';
import { peekHeightPx } from '../../../../utils/mobile/safeArea';

// A real building id/floor id from src/data/map/buildings.json so FloorStack
// and BuildingRoomList have something real to key off.
const BUILDING_ID = 54678;
const FLOOR_ID = 67547;

// The search tests swap these for spies; later tests need the real ones.
const { focusRoomByCode, setMapSearchQuery } = useAppStore.getState();

beforeEach(() => {
  useAppStore.setState({
    focusRoomByCode,
    setMapSearchQuery,
    language: 'cz',
    mapSheetState: 'peek',
    activeBuildingId: null,
    activeFloorId: null,
    roomsByBuilding: {},
    mapEvents: [],
    societyMapEvents: [],
    mapSelection: null,
    mapEventsOpen: false,
    mapCardReturn: null,
    adminConsoleOpen: false,
    adminRole: null,
  } as never);
});

// snapDetent is the real one everywhere except in the micro-flick test, which
// needs a detent change from a sub-slop drag without depending on how fast the
// machine delivered the events. See that test for why.
let forceDetentFlip = false;
vi.mock('../../primitives/sheetDrag', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../primitives/sheetDrag')>();
  return {
    ...actual,
    snapDetent: (from: 'peek' | 'expanded', dy: number, dt: number) =>
      forceDetentFlip
        ? from === 'expanded'
          ? 'peek'
          : 'expanded'
        : actual.snapDetent(from, dy, dt),
  };
});

/**
 * Collapsing while a pin's card is open used to strand both the sheet and the
 * pin.
 *
 * The sheet, because it is sized by its CONTENT while a card shows, and at
 * peek that content is one short row: ~52px, well under the 166px band the
 * floating BottomNav is drawn over, so the hint row ended up half-buried
 * behind the nav pill.
 *
 * The pin, because the effect that opens the sheet for a selection keys on
 * the selected place's REFERENCE — the same object every time that bubble is
 * tapped — so with the selection still set at peek, tapping the pin again
 * changed no dep, ran no effect, and did nothing at all. Measured: the sheet
 * stayed at 166px. Collapsing therefore drops the selection, which also keeps
 * the peek row honest: it offers the events list, and that is what it must
 * open.
 */
const CARD = {
  kind: 'sportPlace',
  place: {
    id: 'court',
    sport: 'basketball',
    name: 'Hřiště u koleje',
    coord: [16.6123, 49.2141],
    url: 'https://sportera.cz/court',
    hours: 'nonstop',
    surface: 'tartan',
    count: 2,
    near: { building: 'Q', metres: 120 },
  },
};

describe('MapScreen', () => {
  const EVENT = {
    id: 'ev1',
    title: 'Deskovky',
    url: '',
    date: '2026-08-18',
    endDate: null,
    time: '18:30',
    location: 'Mystica',
    imageUrl: null,
    organizerKey: 'pef',
    societyId: 'supef',
    coord: [16.5952946, 49.2235078] as [number, number],
    roomCode: null,
    venueKind: 'offcampus' as const,
    category: 'boardgames' as const,
  };

  // Regression: the phone map listed society events in the Akce tab but never
  // drew them, because EventLayer was mounted only by the desktop CampusMapView
  // and the admin console. A society could publish an event and find no pin for
  // it on any student's phone.
  // Regression: a drag ends in a click on whatever was under the finger. The
  // handle and tabs guarded against that; the sheet's CONTENT did not — so
  // collapsing the sheet with a drag starting on a card could press one of its
  // buttons as a side effect. Events left the sheet (MapEventCard, MapEventsPanel); a pin's
  // card is what it carries now, so a card is what these drive.
  it('swallows the click that ends a drag, so content actions do not fire', () => {
    useAppStore.setState({ mapSelection: CARD } as never);
    render(<MapScreen />);
    const sheet = screen.getByTestId('map-sheet');
    const back = screen.getByRole('button', { name: 'Mapa' });

    // A drag the sheet absorbs: press on the sheet, move far enough that it
    // consumes the travel, release — then the click the browser still delivers.
    //
    // UPWARD, though the reported gesture was a collapse. A card open means the
    // sheet is at `half` (the effect puts it there), and a downward drag from
    // half lands on peek, where collapsing clears the selection by design —
    // so a swallowed click and a working one would both leave it null and this
    // test could no longer tell them apart. Upward exercises the same
    // suppression against an outcome only Back can produce.
    fireEvent.pointerDown(sheet, { clientY: 260 });
    fireEvent.pointerMove(sheet, { clientY: 100 });
    fireEvent.pointerUp(sheet, { clientY: 100 });
    fireEvent.click(back);

    // Still selected: the drag moved the sheet, it did not press Back.
    expect(useAppStore.getState().mapSelection).not.toBeNull();
  });

  // Regression: a cancelled drag left the suppression flag set, so the swallow
  // above would eat the student's NEXT legitimate tap instead of the click that
  // ended the drag. pointercancel is the browser taking the gesture, and it
  // produces no click — there is nothing to suppress.
  it('does not eat the next tap after the browser cancels a drag', () => {
    useAppStore.setState({ mapSelection: CARD } as never);
    render(<MapScreen />);
    const sheet = screen.getByTestId('map-sheet');

    fireEvent.pointerDown(sheet, { clientY: 100 });
    fireEvent.pointerMove(sheet, { clientY: 260 });
    fireEvent.pointerCancel(sheet);

    // The next tap is a real one and must go through.
    fireEvent.click(screen.getByRole('button', { name: 'Mapa' }));
    expect(useAppStore.getState().mapSelection).toBeNull();
  });

  // Regression: consumesTravel is true for a single pixel, so a tap with the
  // normal jitter of a finger set the drag flag and the capture handler ate it.
  // Cards, RSVPs and tabs went intermittently unresponsive.
  it('treats a tap with slight finger drift as a tap, not a drag', () => {
    useAppStore.setState({ mapSelection: CARD } as never);
    render(<MapScreen />);
    const sheet = screen.getByTestId('map-sheet');

    // No pointerUp on purpose. It does not touch the suppression flag, but it
    // DOES run snapDetent, and 3px in the sub-millisecond gap between synthetic
    // events reads as a fast flick — the sheet would move and test the detent
    // rule instead of the slop.
    fireEvent.pointerDown(sheet, { clientY: 100 });
    fireEvent.pointerMove(sheet, { clientY: 103 }); // 3px — under the slop
    fireEvent.click(screen.getByRole('button', { name: 'Mapa' }));

    expect(useAppStore.getState().mapSelection).toBeNull();
  });

  // Regression: a flick shorter than the slop but fast enough for snapDetent
  // moved the sheet while still counting as a tap, so the trailing click landed
  // on whatever was under the finger — pressing it as a side effect.
  it('suppresses the click when a fast micro-flick changes the detent', () => {
    // snapDetent is stubbed (see the mock above) rather than produced by
    // timing: jsdom fills e.timeStamp from the real clock, so the same three
    // pixels were a fast flick on an idle laptop and a slow drag on a loaded CI
    // runner. This test is about what happens WHEN the detent changes under a
    // tap; the velocity rule that decides it is covered in sheetDrag.test.ts.
    forceDetentFlip = true;
    try {
      useAppStore.setState({ mapSelection: CARD } as never);
      render(<MapScreen />);
      const sheet = screen.getByTestId('map-sheet');

      // 3px, under DRAG_SLOP_PX, so the gesture is still a tap.
      fireEvent.pointerDown(sheet, { clientY: 100 });
      fireEvent.pointerMove(sheet, { clientY: 103 });
      fireEvent.pointerUp(sheet, { clientY: 103 });
      expect(useAppStore.getState().mapSheetState).toBe('expanded');

      // The click the browser still delivers must not press Back.
      fireEvent.click(screen.getByRole('button', { name: 'Mapa' }));
      expect(useAppStore.getState().mapSelection).not.toBeNull();
    } finally {
      forceDetentFlip = false;
    }
  });

  it('mounts the event layer so society pins are drawn', () => {
    useAppStore.setState({ mapEvents: [EVENT] } as never);
    render(<MapScreen />);
    expect(screen.getByTestId('mock-event-layer')).toBeInTheDocument();
  });

  // A tapped pin used to open the event in the sheet. On a phone it is a page
  // of its own now (RE-002): the sheet stays out of it, and Back leads to the
  // overview of every event, not back to the bare map.
  it('shows a tapped event as a card over the map, and Back closes it', () => {
    useAppStore.setState({
      mapEvents: [EVENT],
      mapSelection: { kind: 'event', event: EVENT },
    } as never);
    render(<MapScreen />);

    expect(screen.getByTestId('map-event-card')).toBeInTheDocument();
    expect(screen.queryByTestId('map-events-panel')).not.toBeInTheDocument();
    expect(screen.queryByTestId('map-sheet')).not.toBeInTheDocument();
    // By role, not text: the boardgames category label is also "Deskovky",
    // so a bare text query matches the card's category row as well.
    expect(screen.getByRole('heading', { name: 'Deskovky' })).toBeInTheDocument();

    act(() => void useAppStore.getState().mapEventsBack());
    expect(useAppStore.getState().mapSelection).toBeNull();
    expect(screen.queryByTestId('map-event-card')).not.toBeInTheDocument();
  });

  it('mounts the map canvas', () => {
    render(<MapScreen />);
    expect(screen.getByTestId('mock-map-canvas')).toBeInTheDocument();
  });

  /**
   * targetSdk 36 draws the app edge-to-edge on Android 15+, so the window
   * runs under the system navigation bar and the floating BottomNav — which
   * this band reserves space for — had to move up by the inset. The band has
   * to move with it, and so does the DRAG FLOOR: the resting height is a
   * class and the floor is JavaScript, and if only the class grows a drag
   * undershoots the resting height by the whole system bar and snaps back.
   */
  it('grows the closed band and its drag floor by the bottom inset', () => {
    document.documentElement.style.setProperty('--safe-bottom', '48px');
    __resetSafeBottomCache();
    try {
      render(<MapScreen />);
      // A lesson at a building with no floor plan: the band that says so.
      act(() => useAppStore.getState().focusRoomByCode('T18'));
      const sheet = screen.getByTestId('map-sheet');
      expect(sheet.className).toContain('calc(166px_+_var(--safe-bottom,0px))');

      // From `half`, because peek does not absorb downward travel — it IS the
      // floor, so the clamp can only be observed on the way down to it. Far
      // enough that the clamp binds rather than the finger.
      act(() => {
        useAppStore.setState({ mapSheetState: 'half' } as never);
      });
      fireEvent.pointerDown(sheet, { clientY: 200 });
      fireEvent.pointerMove(sheet, { clientY: 800 });
      expect(sheet.style.height).toBe(`${peekHeightPx(48)}px`);
      fireEvent.pointerUp(sheet, { clientY: 800 });
    } finally {
      document.documentElement.style.removeProperty('--safe-bottom');
      __resetSafeBottomCache();
    }
  });

  /**
   * The closed band used to name the next event, over a sheet that had to be
   * dragged up over the map to read the week. With the events on a page of
   * their own the map owns the screen: no band, no tabs, until something gives
   * the sheet a job.
   */
  it('shows no sheet over the map until something is picked', () => {
    useAppStore.setState({ mapEvents: [EVENT] } as never);
    render(<MapScreen />);
    expect(screen.queryByTestId('map-sheet')).not.toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getByTestId('map-events-button')).toBeInTheDocument();
  });

  // A room note alone has nothing above it: opening would be an empty panel.
  it('keeps a room note closed, with no chevron offering more', () => {
    render(<MapScreen />);
    act(() => useAppStore.getState().focusRoomByCode('T18'));
    const band = screen.getByTestId('map-sheet-peek');
    expect(band).toHaveTextContent('T18');
    expect(band.querySelector('svg')).toBeNull();
    fireEvent.click(band);
    expect(useAppStore.getState().mapSheetState).toBe('peek');
  });

  it('the map canvas stays mounted while the Akce panel opens and closes', () => {
    render(<MapScreen />);
    const canvas = screen.getByTestId('mock-map-canvas');
    fireEvent.click(screen.getByTestId('map-events-button'));
    expect(screen.getByTestId('map-events-panel')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('map-events-scrim'));
    // Same mounted node, not a fresh one — proves MapCanvas wasn't torn down
    // and rebuilt under the panel.
    expect(screen.getByTestId('mock-map-canvas')).toBe(canvas);
  });

  it('typing in the search bar updates mapSearchQuery', () => {
    const setMapSearchQuery = vi.fn();
    useAppStore.setState({ setMapSearchQuery, mapSearchQuery: '', mapSearchResults: [] });
    render(<MapScreen />);
    fireEvent.change(screen.getByPlaceholderText('Najdi místnost, budovu, akci…'), {
      target: { value: 'Q01' },
    });
    expect(setMapSearchQuery).toHaveBeenCalledWith('Q01');
  });

  it('shows search results and focuses the room on click, then clears the query', () => {
    const focusRoomByCode = vi.fn();
    const setMapSearchQuery = vi.fn();
    useAppStore.setState({
      focusRoomByCode,
      setMapSearchQuery,
      mapSearchQuery: 'Q01',
      mapSearchResults: [
        {
          kind: 'roomRef',
          entry: { code: 'Q01', name: 'Q01', buildingId: 1, floorId: 1, floorLevel: 1, placeId: 1 },
        },
      ],
    } as never);
    vi.mocked(trackFeatureSignal).mockClear();
    render(<MapScreen />);
    fireEvent.click(screen.getByText('Q01'));
    // No lesson origin: a room search is never a lesson's miss.
    expect(focusRoomByCode).toHaveBeenCalledWith('Q01');
    expect(setMapSearchQuery).toHaveBeenCalledWith('');
    // Counted as a search (spec 2026-12-10), and as nothing a lesson counts.
    expect(trackFeatureSignal).toHaveBeenCalledWith('map_room_searched');
    expect(trackFeatureSignal).not.toHaveBeenCalledWith('map_from_lesson');
  });

  /**
   * There used to be a Budova tab here, listing the active building's room
   * register. Reported as "completely useless, list of rooms" — and it was
   * IS's estate data, untranslated: on Q's ground floor, 88 rows of "Toilet
   * (M)", "Utility", "Kitchen" and "Office". The rooms a student wants are
   * reachable the two ways that work — tapping a polygon on the floor plan, and
   * the search bar that finds a room by code from anywhere.
   *
   * The rooms stay in the store either way (the map's own polygons need them),
   * so this asserts against a populated store: nothing may put the register
   * back on screen.
   */
  it('shows no tab, and no room register, even with a building drilled into', () => {
    useAppStore.setState({
      mapSheetState: 'expanded',
      activeBuildingId: BUILDING_ID,
      activeFloorId: FLOOR_ID,
      roomsByBuilding: {
        [BUILDING_ID]: {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              geometry: { type: 'Polygon', coordinates: [[]] },
              properties: {
                id: 1,
                buildingId: BUILDING_ID,
                floorId: FLOOR_ID,
                floorLevel: 1,
                name: 'BA01N1052',
                type: 'room',
                category: 'teaching',
                label: 'Posluchárna',
                nickname: 'A01',
                passportNumber: 'BA01N1052',
                seats: 40,
                hasProjector: true,
                hasWhiteboard: false,
                code: 1052,
              },
            },
          ],
        },
      },
    });
    render(<MapScreen />);

    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByText('A01')).not.toBeInTheDocument();
    expect(screen.queryByText('Posluchárna')).not.toBeInTheDocument();
  });
});

/**
 * targetSdk 36 forces edge-to-edge, so anything anchored to the top of a screen
 * renders UNDER the status bar (clock, 5G, notification icons) unless it carries
 * --safe-top. Every other screen gets that through ScreenHeader; the map floats
 * its own search bar instead and was missing it, so the search sat behind the
 * clock on a real handset.
 */
describe('MapScreen safe-area inset', () => {
  // Asserted on the CLASS, not an inline style: happy-dom's CSS parser rejects a
  // calc() containing a var() outright, leaving both el.style.marginTop and the
  // style attribute empty for a declaration real browsers apply fine. A Tailwind
  // arbitrary value survives as plain text and matches how the rest of this tree
  // expresses one-off values (h-[70vh], z-[1000]).
  const barClass = () =>
    screen.getByPlaceholderText('Najdi místnost, budovu, akci…').closest('div')?.className ?? '';

  /**
   * The map is the one tab with NO ScreenHeader — it is full-bleed, and a solid
   * title band above the canvas both costs a strip of map and reads as a lid on
   * it. That makes this floating bar the topmost element again, so it is the one
   * that has to carry the inset, or under targetSdk 36's forced edge-to-edge it
   * renders beneath the status bar's clock.
   */
  it('insets the floating search bar below the status bar', () => {
    render(<MapScreen />);
    expect(barClass()).toContain('var(--safe-top');
  });

  /**
   * A flat margin is exactly the bug: it looks right in a desktop browser, where
   * --safe-top resolves to 0, and fails only on the device.
   */
  it('keeps the base spacing on top of the inset', () => {
    render(<MapScreen />);
    expect(barClass()).toMatch(/calc\(.*rem/);
  });

  it('renders no screen header, unlike every other tab', () => {
    render(<MapScreen />);
    expect(screen.queryByLabelText('Rozbalit vývěsku')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Hledat')).not.toBeInTheDocument();
  });
});

/**
 * One stop per gesture. The sheet has three — peek / half / expanded — so a
 * drag or a tap moves to the NEIGHBOURING stop rather than the far end. It
 * carries a pin's card now (the events are a page of their own), so the card
 * is what these drive; a card opens at `half`. The pure rules and their own
 * cases live in primitives/__tests__/sheetDrag.test.ts.
 */
describe('MapSheet drag', () => {
  // The distance-vs-velocity rules live in sheetDrag.test.ts, not here: jsdom
  // stamps its own event timeStamps and ignores the ones fireEvent is given, so
  // every drag reads as an instant flick and a "slow drag" cannot be expressed.
  // Same reason Sheet.test.tsx leaves those cases to the pure tests.
  const drag = (from: number, to: number) => {
    const handle = screen.getByLabelText(/panel mapy/);
    fireEvent.pointerDown(handle, { clientY: from });
    fireEvent.pointerMove(handle, { clientY: to });
    fireEvent.pointerUp(handle, { clientY: to });
  };
  const withCard = (state: 'half' | 'expanded' | 'peek' = 'half') => {
    useAppStore.setState({ mapSelection: CARD } as never);
    render(<MapScreen />);
    // The card's own effect opens the sheet at `half`; any other stop is set
    // after it, as a drag or the calendar would leave it.
    act(() => useAppStore.setState({ mapSheetState: state } as never));
  };

  it('expands when the handle is dragged up', () => {
    withCard();
    drag(600, 400);
    expect(useAppStore.getState().mapSheetState).toBe('expanded');
  });

  it('collapses when the handle is dragged down', () => {
    withCard('expanded');
    drag(300, 500);
    expect(useAppStore.getState().mapSheetState).toBe('half');
  });

  /** Peek is the floor: a drag down from it does not take the band away. */
  it('stays at peek when dragged further down', () => {
    render(<MapScreen />);
    act(() => useAppStore.getState().focusRoomByCode('T18'));
    drag(400, 600);
    expect(useAppStore.getState().mapSheetState).toBe('peek');
    expect(screen.getByTestId('map-sheet')).toBeInTheDocument();
  });

  /**
   * A drag ends in a click as well. Without suppression that click runs the tap
   * toggle and puts the sheet straight back where the drag just took it from —
   * the gesture would look like it did nothing, which is the original bug.
   */
  it('does not let the drag-ending click undo the snap', () => {
    withCard();
    const handle = screen.getByLabelText(/panel mapy/);
    fireEvent.pointerDown(handle, { clientY: 600, timeStamp: 0 });
    fireEvent.pointerMove(handle, { clientY: 400, timeStamp: 100 });
    fireEvent.pointerUp(handle, { clientY: 400, timeStamp: 100 });
    fireEvent.click(handle);
    expect(useAppStore.getState().mapSheetState).toBe('expanded');
  });

  /**
   * The handle is a 4px pill at the very top of a 70vh sheet. Reaching it to
   * collapse means stretching to the top of the screen, so the row below it
   * drags too — the nearest thing to the content you are already looking at.
   */
  it('drags from the heading row, not just the handle', () => {
    withCard('expanded');
    const row = screen.getByRole('button', { name: 'Mapa' });
    fireEvent.pointerDown(row, { clientY: 300 });
    fireEvent.pointerMove(row, { clientY: 500 });
    fireEvent.pointerUp(row, { clientY: 500 });
    expect(useAppStore.getState().mapSheetState).toBe('half');
  });

  it('does not press Back when a drag starts on the heading row', () => {
    withCard('expanded');
    const row = screen.getByRole('button', { name: 'Mapa' });
    fireEvent.pointerDown(row, { clientY: 300 });
    fireEvent.pointerMove(row, { clientY: 500 });
    fireEvent.pointerUp(row, { clientY: 500 });
    fireEvent.click(row);
    expect(useAppStore.getState().mapSheetState).toBe('half');
    expect(useAppStore.getState().mapSelection).not.toBeNull();
  });

  /**
   * Back from a card reads "Mapa", because that is where it goes: the sheet
   * had the events list to return to, and the phone has it on a page of its
   * own now. The card opened over the bare map, so the sheet goes with it.
   */
  it('goes back to the bare map from a card', () => {
    withCard('expanded');
    fireEvent.click(screen.getByRole('button', { name: 'Mapa' }));
    expect(useAppStore.getState().mapSelection).toBeNull();
    expect(screen.queryByTestId('map-sheet')).not.toBeInTheDocument();
  });

  /**
   * `half` is where a card OPENS, and its handle carries the same "Sbalit
   * panel mapy" label the top stop does. The tap used to walk one rung UP the
   * ladder from there, so the collapse affordance made the sheet TALLER:
   * reported as "clicking on the expanded drawer just expands it even more",
   * measured as 365px -> 568px. Collapsing drops the pin with it.
   */
  it('drops the pin and the sheet when the handle is tapped at the middle stop', () => {
    withCard();
    fireEvent.click(screen.getByLabelText(/panel mapy/));
    expect(useAppStore.getState().mapSheetState).toBe('peek');
    expect(useAppStore.getState().mapSelection).toBeNull();
    expect(screen.queryByTestId('map-sheet')).not.toBeInTheDocument();
  });

  it('drops the pin when DRAGGED down to peek with a card open', () => {
    withCard();
    drag(300, 500);
    expect(useAppStore.getState().mapSheetState).toBe('peek');
    expect(useAppStore.getState().mapSelection).toBeNull();
  });

  it('collapses when dragged down from the content area', () => {
    withCard('expanded');
    const body = screen.getAllByText('Hřiště u koleje')[0]!;
    fireEvent.pointerDown(body, { clientY: 300 });
    fireEvent.pointerMove(body, { clientY: 500 });
    fireEvent.pointerUp(body, { clientY: 500 });
    expect(useAppStore.getState().mapSheetState).toBe('half');
  });

  /**
   * The mirror image: while expanded, an UPWARD drag in the content is the
   * student scrolling the card. The sheet is already at its ceiling, so
   * absorbing it would freeze the content in place.
   */
  it('leaves an upward drag in the content to the scroll', () => {
    withCard('expanded');
    const body = screen.getAllByText('Hřiště u koleje')[0]!;
    fireEvent.pointerDown(body, { clientY: 500 });
    fireEvent.pointerMove(body, { clientY: 300 });
    fireEvent.pointerUp(body, { clientY: 300 });
    expect(useAppStore.getState().mapSheetState).toBe('expanded');
  });

  /**
   * jsdom has no touch-action, so only the class can be asserted here. It is
   * load-bearing rather than cosmetic: without it the browser claims the drag as
   * a pan and fires pointercancel partway through — measured at ~20px of a 350px
   * swipe when the other sheets hit this.
   */
  it('marks the heading row as a drag surface for the browser', () => {
    withCard('expanded');
    expect(screen.getByRole('button', { name: 'Mapa' }).className).toContain('touch-none');
  });

  it('still toggles on a plain tap, with no drag in between', () => {
    withCard('peek');
    const handle = screen.getByLabelText(/panel mapy/);
    fireEvent.pointerDown(handle, { clientY: 600, timeStamp: 0 });
    fireEvent.pointerUp(handle, { clientY: 600, timeStamp: 40 });
    fireEvent.click(handle);
    expect(useAppStore.getState().mapSheetState).toBe('half');
  });
});
