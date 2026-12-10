import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useAppStore } from '../../../../../store/useAppStore';
import { DayEventsSheet } from '../../../sheets/DayEventsSheet';
import type { MapEvent } from '../../../../../types/events';

/**
 * RE-006: the sheet over the phone calendar for a day's society events. The
 * tags under the days: WeekDayEvents.test.tsx (Týden), DayChips.denEvents (Den).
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
