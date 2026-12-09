import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useAppStore } from '../../../../../store/useAppStore';
import { DayEventStrip } from '../DayEventStrip';
import { DayEventsSheet } from '../../../sheets/DayEventsSheet';
import type { MapEvent } from '../../../../../types/events';

/**
 * RE-006: society events in the phone calendar — a strip in Den (m5) and a
 * sheet over the calendar for the day. Týden's days: WeekDayEvents.test.tsx.
 */
const ev = (over: Partial<MapEvent>): MapEvent =>
  ({
    id: 'x',
    title: 'Akce',
    description: null,
    url: '',
    date: '2026-12-08',
    endDate: null,
    time: null,
    location: null,
    imageUrl: null,
    organizerKey: 'mendelu',
    societyId: 'nobody',
    coord: null,
    roomCode: null,
    venueKind: 'offcampus',
    category: 'party',
    emoji: null,
    subscribersOnly: false,
    createdAt: null,
    kind: 'event',
    ...over,
  }) as MapEvent;

const pdv = ev({ id: 'pdv', title: 'Pro Dobro Vánoc', time: '10:00', emoji: '1f381' });
const ice = ev({ id: 'ice', title: 'Karneval na ledě', time: '18:00', emoji: '26f8' });
const trip = ev({ id: 'trip', title: 'Výlet', date: '2026-12-07', endDate: '2026-12-09' });

const setEvents = (mapEvents: MapEvent[]) =>
  useAppStore.setState({ mapEvents, mobileSheets: [], now: new Date('2026-12-07T09:00:00') });

describe('Den strip', () => {
  beforeEach(() => setEvents([ice, pdv]));

  it('shows the first event with "od" and +N', () => {
    render(<DayEventStrip dayIso="2026-12-08" />);
    const strip = screen.getByTestId('day-event-strip');
    expect(strip.textContent).toContain('Pro Dobro Vánoc');
    expect(strip.textContent).toContain('od 10:00');
    expect(screen.getByTestId('day-event-strip-more').textContent).toBe('+1');
  });

  it('nothing on a day with no event', () => {
    render(<DayEventStrip dayIso="2026-12-10" />);
    expect(screen.queryByTestId('day-event-strip')).toBeNull();
  });

  it('the title opens that event, +N the day', () => {
    render(<DayEventStrip dayIso="2026-12-08" />);
    fireEvent.click(screen.getByText('Pro Dobro Vánoc'));
    expect(useAppStore.getState().mobileSheets.at(-1)).toEqual({
      kind: 'dayEvents',
      dayIso: '2026-12-08',
      eventId: 'pdv',
    });
    fireEvent.click(screen.getByTestId('day-event-strip-more'));
    expect(useAppStore.getState().mobileSheets.at(-1)).toEqual({
      kind: 'dayEvents',
      dayIso: '2026-12-08',
    });
  });

  // RE-009: opening a day's events from Den teaches what Týden's bubble says.
  it('opening an event here retires the one-time hint', () => {
    useAppStore.setState({ hintSeen: { event_tap: false } } as never);
    render(<DayEventStrip dayIso="2026-12-08" />);
    fireEvent.click(screen.getByText('Pro Dobro Vánoc'));
    expect(useAppStore.getState().hintSeen.event_tap).toBe(true);
  });

  it('a trip is on each of its days, with no time and never an end', () => {
    setEvents([{ ...trip, time: '07:00' }]);
    render(<DayEventStrip dayIso="2026-12-08" />);
    const text = screen.getByTestId('day-event-strip').textContent ?? '';
    expect(text).toContain('Výlet');
    expect(text).not.toContain('od');
    expect(text).not.toMatch(/konec|neznám/);
  });

  it('an event the student may not see is not shown', () => {
    useAppStore.setState({
      mapEvents: [{ ...pdv, subscribersOnly: true }],
      societies: {},
    });
    render(<DayEventStrip dayIso="2026-12-08" />);
    expect(screen.queryByTestId('day-event-strip')).toBeNull();
  });
});

describe('the day sheet', () => {
  beforeEach(() => setEvents([ice, pdv]));

  it('lists the day, and a row opens its card in the same sheet', () => {
    render(<DayEventsSheet sheet={{ dayIso: '2026-12-08' }} onClose={() => {}} />);
    const sheet = screen.getByTestId('day-events-sheet');
    const titles = Array.from(sheet.querySelectorAll('li')).map((li) => li.textContent);
    expect(titles[0]).toContain('Pro Dobro Vánoc');
    expect(titles[1]).toContain('Karneval na ledě');
    fireEvent.click(screen.getByText('Karneval na ledě'));
    expect(screen.getByRole('heading', { name: 'Karneval na ledě' })).toBeTruthy();
    // Back to the list, and the map was never asked for.
    fireEvent.click(screen.getByLabelText(/zpět|back/i));
    expect(screen.getByText('Pro Dobro Vánoc')).toBeTruthy();
    expect(useAppStore.getState().mobileTab).not.toBe('map');
  });

  // Review of #846: a campus venue focused a map hidden behind the calendar.
  it('a campus venue on the card closes the sheet and shows the map', () => {
    setEvents([{ ...pdv, roomCode: 'BA39N6006', venueKind: 'campus' }]);
    useAppStore.setState({ mobileTab: 'calendar' } as never);
    let closed = false;
    render(
      <DayEventsSheet
        sheet={{ dayIso: '2026-12-08', eventId: 'pdv' }}
        onClose={() => (closed = true)}
      />
    );
    fireEvent.click(screen.getByText('Q6.06'));
    expect(closed).toBe(true);
    expect(useAppStore.getState().mobileTab).toBe('map');
    expect(useAppStore.getState().mapSelection).toMatchObject({ kind: 'roomRef' });
  });

  it('opened on one event, shows its card at once', () => {
    render(<DayEventsSheet sheet={{ dayIso: '2026-12-08', eventId: 'pdv' }} onClose={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Pro Dobro Vánoc' })).toBeTruthy();
  });
});
