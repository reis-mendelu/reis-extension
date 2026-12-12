import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { EventDetailCard } from '../EventDetailCard';
import type { MapEvent } from '../../../types/events';

// Elijah's review of RE-005 against mockup m2 (6 December 2026).
const ev: MapEvent = {
  id: 'e1',
  title: 'Workshop EY',
  url: '',
  date: '2099-07-10',
  endDate: null,
  time: '17:00',
  location: 'Orlí 36',
  imageUrl: null,
  organizerKey: 'pef',
  societyId: 'supef',
  coord: [16.6, 49.2],
  roomCode: null,
  venueKind: 'offcampus',
  category: 'party',
};

beforeEach(() => useAppStore.setState({ language: 'cz', adminConsoleOpen: false }));

describe('the event card, as in m2', () => {
  it('marks the date with a calendar, not a clock', () => {
    const { container } = render(<EventDetailCard event={ev} />);
    expect(container.querySelector('.lucide-calendar-days')).not.toBeNull();
    expect(container.querySelector('.lucide-clock')).toBeNull();
  });

  // A tap on a phone leaves the hover state behind, so `hover:underline`
  // underlined the place on the phone and not in the extension.
  it.each([['a room', { ...ev, roomCode: 'Q01', coord: null }]])(
    'shows %s in lime and bold, never underlined',
    (_, event) => {
      render(<EventDetailCard event={event as MapEvent} />);
      const venue = screen.getByText(/Orlí 36|Q01/).closest('a,button')!;
      expect(venue.className).toContain('font-bold');
      expect(venue.className).toContain('text-[var(--tone-primary)]');
      expect(venue.className).not.toContain('underline');
    }
  );

  // Dominik, 12. 12.: on the map's own card a street is a name, not a link;
  // the "Otevřít v mapách" button is the way to Maps.
  it('shows a street bold but as plain text', () => {
    render(<EventDetailCard event={ev} />);
    const name = screen.getByText(/Orlí 36/);
    expect(name.closest('a,button')).toBeNull();
    expect(name.className).toContain('font-bold');
  });
});
