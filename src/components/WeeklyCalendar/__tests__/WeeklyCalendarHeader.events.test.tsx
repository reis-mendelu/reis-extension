import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { WeeklyCalendarHeader } from '../WeeklyCalendarHeader';
import { useAppStore } from '../../../store/useAppStore';
import type { DateInfo } from '../../../types/calendarTypes';
import type { MapEvent } from '../../../types/events';

/**
 * RE-006 in the extension: the phone's Týden rule in the week header — up to
 * two emoji then +N under a day's name, a click opening the day's list in a
 * popover and from it the card. Nothing among the hours.
 */
const WEEK: DateInfo[] = [7, 8, 9, 10, 11].map((d) => ({
  weekday: '',
  day: String(d),
  month: '12',
  year: '2026',
  full: `${d}. 12. 2026`,
}));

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
const quiz = ev({ id: 'quiz', title: 'Kvíz', time: '19:00' });
const trip = ev({ id: 'trip', title: 'Výlet', date: '2026-12-09', endDate: '2026-12-10' });

const renderHeader = () =>
  render(
    <WeeklyCalendarHeader
      weekDates={WEEK}
      todayIndex={0}
      holidaysByDay={[null, null, null, null, null]}
      dayCount={5}
    />
  );

const setEvents = (mapEvents: MapEvent[]) =>
  useAppStore.setState({
    language: 'cz',
    menu: [],
    hintSeen: { event_tap: true },
    mapEvents,
    now: new Date('2026-12-07T09:00:00'),
  } as never);

const day = (iso: string) =>
  screen.queryAllByTestId('header-event-day').find((b) => b.dataset.dayIso === iso);

describe('WeeklyCalendarHeader — society events', () => {
  beforeEach(() => setEvents([ice, pdv, quiz, trip]));

  it('a tag under the day: the count on a busy day, a trip running across its days', () => {
    renderHeader();
    const tue = day('2026-12-08')!;
    const tag = within(tue).getByTestId('day-event-chip');
    expect(tag.textContent).toContain('akce');
    expect(tag.querySelectorAll('img')).toHaveLength(1);
    // Every day of the trip is a control; the tag starts where the run does,
    // and a day under it keeps its count for a screen reader.
    expect(day('2026-12-09')).toBeTruthy();
    expect(day('2026-12-10')).toHaveAccessibleName(/Akce tento den: 1$/);
    expect(day('2026-12-07')).toBeUndefined();
  });

  it('the header grows only while there are events to show', () => {
    const { unmount } = renderHeader();
    expect(screen.getByTestId('weekly-calendar-header').className).toContain('h-[74px]');
    unmount();
    setEvents([]);
    renderHeader();
    expect(screen.getByTestId('weekly-calendar-header').className).toContain('h-[48px]');
    expect(screen.queryAllByTestId('header-event-day')).toHaveLength(0);
  });

  it('a click opens the day’s list, a row its card, back returns to the list', () => {
    renderHeader();
    fireEvent.click(day('2026-12-08')!);
    const pop = screen.getByTestId('header-events-popover');
    expect(pop.textContent).toContain('Akce · Úterý 8. 12.');
    const titles = within(pop)
      .getAllByRole('button')
      .map((b) => b.textContent ?? '');
    // Sorted by time: 10:00, 18:00, 19:00.
    expect(titles.findIndex((t) => t.includes('Pro Dobro'))).toBeLessThan(
      titles.findIndex((t) => t.includes('Karneval'))
    );
    fireEvent.click(within(pop).getByText('Karneval na ledě'));
    expect(screen.getByRole('heading', { name: 'Karneval na ledě' })).toBeInTheDocument();
    expect(within(pop).queryByText('Pro Dobro Vánoc')).toBeNull();
    fireEvent.click(within(pop).getByLabelText('Zpět'));
    expect(within(pop).getByText('Pro Dobro Vánoc')).toBeInTheDocument();
  });

  // Review of #846: the card's campus venue went to a map nobody could see.
  it('a campus venue on the card closes the popover and shows the map', () => {
    setEvents([{ ...pdv, roomCode: 'BA39N6006', venueKind: 'campus' }]);
    let shown = false;
    render(
      <WeeklyCalendarHeader
        weekDates={WEEK}
        todayIndex={0}
        holidaysByDay={[null, null, null, null, null]}
        dayCount={5}
        onShowMap={() => (shown = true)}
      />
    );
    // One event: its card at once (RE-009).
    fireEvent.click(day('2026-12-08')!);
    fireEvent.click(screen.getByText('Q6.06'));
    expect(shown).toBe(true);
    expect(screen.queryByTestId('header-events-popover')).toBeNull();
  });

  it('Escape and a click outside close it', () => {
    renderHeader();
    fireEvent.click(day('2026-12-08')!);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('header-events-popover')).toBeNull();
    fireEvent.click(day('2026-12-08')!);
    fireEvent.mouseDown(document.body);
    expect(screen.queryByTestId('header-events-popover')).toBeNull();
  });
});

/**
 * RE-009: the whole header cell — date, name and tag — is the control, one
 * event opens its card at once, a day without events is a plain label, and a
 * one-time bubble says so ("Klikni", it is a mouse here).
 */
describe('WeeklyCalendarHeader — RE-009', () => {
  beforeEach(() => setEvents([ice, pdv, quiz, { ...trip, date: '2026-12-10', endDate: null }]));

  it('the date and the name are inside the control, with the day’s tag', () => {
    renderHeader();
    const tue = day('2026-12-08')!;
    expect(tue.textContent).toContain('8');
    expect(tue.textContent).toContain('Úterý');
    const tag = within(tue).getByTestId('day-event-chip');
    expect(tag.className).toContain('bg-primary/10');
    // Named by the date and day it shows, then the count: never only the count,
    // which two days can share (Greptile and cubic on #853).
    expect(tue).toHaveAccessibleName(/^8\s*Úterý.*Akce tento den: 3$/);
    expect(day('2026-12-10')).toHaveAccessibleName(/^10\s*Čtvrtek.*Akce tento den: 1$/);
    expect(tag.className).toContain('group-active:');
    expect(within(day('2026-12-10')!).getByTestId('day-event-chip').textContent).toContain('Výlet');
  });

  it('one event opens its card at once, with no way back to a list', () => {
    renderHeader();
    fireEvent.click(day('2026-12-10')!);
    const pop = screen.getByTestId('header-events-popover');
    expect(within(pop).getByRole('heading', { name: 'Výlet' })).toBeInTheDocument();
    expect(within(pop).queryByLabelText('Zpět')).toBeNull();
  });

  it('a day without events is no control at all', () => {
    renderHeader();
    expect(day('2026-12-07')).toBeUndefined();
    fireEvent.click(screen.getByText('Pondělí'));
    expect(screen.queryByTestId('header-events-popover')).toBeNull();
  });

  it('the one-time bubble: shown while unseen, gone on a click or an opened day', () => {
    useAppStore.setState({ hintSeen: { event_tap: false } } as never);
    const { unmount } = renderHeader();
    expect(screen.getByTestId('event-tap-hint').textContent).toContain('Klikni a uvidíš akci');
    fireEvent.click(screen.getByTestId('event-tap-hint'));
    expect(screen.queryByTestId('event-tap-hint')).toBeNull();
    expect(useAppStore.getState().hintSeen.event_tap).toBe(true);
    unmount();
    useAppStore.setState({ hintSeen: { event_tap: false } } as never);
    renderHeader();
    fireEvent.click(day('2026-12-08')!);
    expect(screen.queryByTestId('event-tap-hint')).toBeNull();
    expect(useAppStore.getState().hintSeen.event_tap).toBe(true);
  });
});
