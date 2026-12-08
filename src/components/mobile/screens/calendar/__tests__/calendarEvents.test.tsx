import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { useAppStore } from '../../../../../store/useAppStore';
import { DayEventStrip } from '../DayEventStrip';
import { WeekEventEmojiRow } from '../WeekEventEmojiRow';
import { DayChips } from '../DayChips';
import { DayEventsSheet } from '../../../sheets/DayEventsSheet';
import type { MapEvent } from '../../../../../types/events';

/**
 * RE-006: society events in the phone calendar — a strip in Den (m5), emoji
 * under each day in Týden (m6), and a sheet over the calendar for the day.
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

describe('Týden emoji row', () => {
  const props = {
    selectedIso: '2026-12-08',
    lessonDates: new Set<string>(),
    columnMinWidths: {},
  };

  it('two emoji at most, then +N, and a tap opens the day', () => {
    setEvents([pdv, ice, trip]);
    render(<WeekEventEmojiRow {...props} />);
    const days = screen.getAllByTestId('week-event-day');
    const tue = days.find((d) => d.dataset.dayIso === '2026-12-08')!;
    expect(within(tue).getByTestId('week-event-two').querySelectorAll('img')).toHaveLength(2);
    expect(within(tue).getByTestId('week-event-more').textContent).toBe('+1');
    fireEvent.click(tue);
    expect(useAppStore.getState().mobileSheets.at(-1)).toEqual({
      kind: 'dayEvents',
      dayIso: '2026-12-08',
    });
  });

  it('every day keeps its slot, events or not, so the grid does not move', () => {
    setEvents([pdv]);
    render(<WeekEventEmojiRow {...props} />);
    const row = screen.getByTestId('week-event-row');
    // 18px, straight under the chips (Elijah 8. 12.: the gap was 33px).
    expect(row.className).toContain('h-[18px]');
    // Five weekdays: one button, four empty slots of the same flex share.
    expect(row.querySelectorAll('[data-testid="week-event-day"]')).toHaveLength(1);
    expect(row.lastElementChild?.previousElementSibling?.children).toHaveLength(5);
  });

  // Review of #846: a Saturday party for a student never taught at weekends.
  it('a weekend event gets its day', () => {
    const sat = ev({ id: 'sat', title: 'Sobotní párty', date: '2026-12-12', emoji: '1f389' });
    setEvents([sat, pdv]);
    render(<WeekEventEmojiRow {...props} />);
    const days = screen.getAllByTestId('week-event-day').map((d) => d.dataset.dayIso);
    expect(days).toContain('2026-12-12');
  });

  // Elijah 8. 12.: by the column's width, not the day count. Both layouts are
  // rendered and the cell's container query picks one, so a wide iPad week of
  // seven keeps two emoji and a narrow phone one shows one and the count.
  it('renders both layouts: two emoji and a count, or one and the count beside it', () => {
    const quiz = ev({ id: 'quiz', title: 'Kvíz', time: '19:00', emoji: '2753' });
    setEvents([pdv, ice, quiz]);
    render(<WeekEventEmojiRow {...props} />);
    const tue = screen
      .getAllByTestId('week-event-day')
      .find((d) => d.dataset.dayIso === '2026-12-08')!;
    expect(tue.className).toContain('@container');
    const two = within(tue).getByTestId('week-event-two');
    const one = within(tue).getByTestId('week-event-one');
    expect(two.className).toContain('@[44px]:flex');
    expect(one.className).toContain('@[44px]:hidden');
    expect(two.querySelectorAll('img')).toHaveLength(2);
    const more = within(two).getByTestId('week-event-more');
    expect(more.textContent).toBe('+1');
    expect(one.querySelectorAll('img')).toHaveLength(1);
    expect(one.textContent).toBe('+2');
    // Grey text, not a lime pill: lime in the calendar is today (Elijah 8. 12.).
    for (const count of [more, one.querySelector('span')!]) {
      expect(count.className).toContain('text-base-content/70');
      expect(count.className).not.toMatch(/bg-primary|text-primary-content/);
    }
  });

  // The chips lose their holiday slot when this row is there, so a holiday
  // without events says its word here instead.
  it('says "svátek" on a holiday without events', () => {
    const xmas = ev({ id: 'xmas', title: 'Vánoční trh', date: '2026-12-21', emoji: '1f384' });
    setEvents([xmas]);
    render(<WeekEventEmojiRow {...props} selectedIso="2026-12-21" />);
    const holidays = screen
      .getAllByTestId('week-event-holiday')
      .filter((h) => h.textContent !== '');
    expect(holidays).toHaveLength(2); // Thursday 24 and Friday 25 December
    // "holiday" at 10px is 35px, a seventh of a 320pt phone is 31.
    expect(holidays[0]!.className).toContain('max-[359px]:text-[9px]');
  });

  // Elijah 8. 12.: the emoji 4–6px under the day's name. With the row there
  // the chips keep no slot and no padding under them; without it, as before.
  it('the week chips drop their bottom slot only when the row is there', () => {
    const slotOf = () =>
      screen.getByRole('button', { name: /\b9\b/ }).querySelectorAll(':scope > span').length;
    const chips = (
      <DayChips selectedIso="2026-12-08" onSelect={() => {}} lessonDates={new Set()} view="week" />
    );
    const { unmount } = render(chips);
    expect(slotOf()).toBe(1);
    expect(screen.getByRole('button', { name: /\b9\b/ }).className).toContain('pb-0');
    unmount();
    setEvents([]);
    render(chips);
    expect(slotOf()).toBe(2);
  });

  it('no row at all when there are no events anywhere', () => {
    setEvents([]);
    render(<WeekEventEmojiRow {...props} />);
    expect(screen.queryByTestId('week-event-row')).toBeNull();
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
