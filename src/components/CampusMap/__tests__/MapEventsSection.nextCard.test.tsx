import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MapEventsSection } from '../MapEventsSection';
import { useAppStore } from '../../../store/useAppStore';
import { neutralSociety } from '../../../utils/societies/resolveSociety';
import { localTodayIso } from '../eventWindow';
import { MOCK_MAP_EVENTS } from './fixtures/mockMapEvents';
import type { MapEvent } from '../../../types/events';
import { trackMapEventView } from '../../../api/featureUsage';

vi.mock('../../../api/featureUsage', () => ({
  trackMapEventView: vi.fn(),
  trackFeatureSignal: vi.fn(),
}));

// RE-002, mockup m3: the soonest event leads as a big "Nejbližší" card, and
// the rest are grouped by day with the time in front.

function inDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return localTodayIso(d);
}

const base = MOCK_MAP_EVENTS[1]!; // PEF Kvíz, Q01, supef
const first: MapEvent = { ...base, id: 'a', title: 'Workshop EY', date: inDays(3), time: '09:00' };
const second: MapEvent = { ...base, id: 'b', title: 'Kvíz', date: inDays(3), time: '18:30' };
const third: MapEvent = { ...base, id: 'c', title: 'Svařák', date: inDays(5), time: null };

beforeEach(() => {
  vi.mocked(trackMapEventView).mockClear();
  useAppStore.setState({
    mapEvents: [third, second, first],
    mapSelection: null,
    language: 'cz',
    mapLaterExpanded: false,
    societies: { supef: { ...neutralSociety('supef'), name: 'SU PEF' } },
  });
});

const card = () => screen.getByTestId('next-event-card');
// A row's words, without the society badge's glyph on its tile.
const rowText = (title: string) => {
  const row = screen.getByText(title).closest('button')!.cloneNode(true) as HTMLElement;
  row.querySelector('[data-testid="event-row-society"]')?.remove();
  return row.textContent ?? '';
};

describe('the "Nejbližší" card', () => {
  it('is the soonest event, with its countdown, place and society', () => {
    render(<MapEventsSection />);
    expect(within(card()).getByText('Workshop EY')).toBeTruthy();
    expect(within(card()).getByText('Nejbližší · za 3 dny')).toBeTruthy();
    expect(card().textContent).toContain('· od 9:00 · Q01 · SU PEF');
  });

  it('is not repeated in the list below it', () => {
    render(<MapEventsSection />);
    expect(screen.getAllByText('Workshop EY')).toHaveLength(1);
  });

  it('offers "Do kalendáře"', () => {
    render(<MapEventsSection />);
    const add = within(card()).getByRole('link', { name: 'Do kalendáře' });
    expect(add.getAttribute('href')).toContain('calendar.google.com');
  });

  it('opens the event like a row does, and counts it as a map view', async () => {
    render(<MapEventsSection />);
    await userEvent.click(within(card()).getByText('Workshop EY'));
    expect(useAppStore.getState().mapSelection).toMatchObject({ event: { id: 'a' } });
    expect(trackMapEventView).toHaveBeenCalledWith('a');
  });

  // m3: the line reads when (bold, in the ink), where (lime), who (grey).
  it('puts the day and time in bold, ahead of the place', () => {
    render(<MapEventsSection />);
    const when = within(card()).getByText(/· od 9:00$/);
    expect(when.className).toContain('font-bold');
    expect(within(card()).getByText('Q01').className).toContain('font-bold');
  });

  it('says "Dnes" for an event today', () => {
    useAppStore.setState({ mapEvents: [{ ...first, date: localTodayIso() }] });
    render(<MapEventsSection />);
    expect(within(card()).getByText('Nejbližší · Dnes')).toBeTruthy();
  });
});

describe('the list under it', () => {
  it('groups by day, each heading with its countdown', () => {
    render(<MapEventsSection />);
    // Day 3 still has the 18:30 Kvíz (the 9:00 one is the card), day 5 the Svařák.
    expect(screen.getAllByText('za 3 dny')).toHaveLength(1);
    expect(screen.getByText('za 5 dní')).toBeTruthy();
  });

  it('puts the time in front of the row, and no day line under the title', () => {
    render(<MapEventsSection />);
    expect(rowText('Kvíz')).toMatch(/^od18:30Kvíz/);
    expect(rowText('Kvíz')).not.toMatch(/za 3 dny|·/);
  });

  it('badges each row with the society that runs it (m3)', () => {
    render(<MapEventsSection />);
    const row = screen.getByText('Kvíz').closest('button')!;
    expect(within(row).getByTestId('event-row-society')).toHaveTextContent(/SU|S/);
  });

  it('a running trip sits under today and says until when', () => {
    const trip = (id: string, title: string, from: number): MapEvent => ({
      ...base,
      id,
      title,
      date: inDays(from),
      endDate: inDays(2),
      time: '08:00',
    });
    useAppStore.setState({ mapEvents: [trip('t1', 'Lyžák', -3), trip('t2', 'Vodák', -2)] });
    render(<MapEventsSection />);
    // The earlier start is the card, and the card reads "Probíhá".
    expect(card().textContent).toMatch(/Lyžák.*Probíhá · do/);
    // The other is a row under today's heading, with no time in front.
    expect(screen.getByText('Dnes')).toBeTruthy();
    expect(rowText('Vodák')).toMatch(/^Vodák.*Probíhá · do/);
  });

  // Elijah: a trip shows its span on the card and in the row, as the detail does.
  it('a trip that has not started shows its range, on the card and in its row', () => {
    const trip = (id: string, title: string, from: number, to: number): MapEvent => ({
      ...base,
      id,
      title,
      date: inDays(from),
      endDate: inDays(to),
      time: null,
    });
    useAppStore.setState({ mapEvents: [trip('t1', 'Lyžák', 2, 6), trip('t2', 'Vodák', 3, 5)] });
    render(<MapEventsSection />);
    expect(card().textContent).toMatch(/Lyžák.* – /);
    expect(rowText('Vodák')).toMatch(/^Vodák.+ – .+/);
  });
});
