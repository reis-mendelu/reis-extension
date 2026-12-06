import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { EventDetailCard } from '../EventDetailCard';
import { EventRow } from '../EventRow';
import { MOCK_MAP_EVENTS } from './fixtures/mockMapEvents';
import type { MapEvent } from '../../../types/events';

// RE-007, mockup m7: the poster leads the event card and fills the list tile.
const POSTER = 'https://example.supabase.co/storage/v1/object/public/event-posters/supef/x.webp';
const withPoster: MapEvent = { ...MOCK_MAP_EVENTS[1]!, imageUrl: POSTER };
const t = (k: string) => k;

beforeEach(() => useAppStore.setState({ language: 'cz' }));

describe('the poster on the event card', () => {
  it('leads the card, lazily, named for the event', () => {
    render(<EventDetailCard event={withPoster} />);
    const img = screen.getByTestId('event-poster');
    expect(img.getAttribute('src')).toBe(POSTER);
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('alt')).toBe('Plakát: PEF Kvíz');
  });

  it('is absent without one, and the card keeps its logo header', () => {
    render(<EventDetailCard event={{ ...withPoster, imageUrl: null }} />);
    expect(screen.queryByTestId('event-poster')).toBeNull();
    expect(screen.getByText('PEF Kvíz')).toBeTruthy();
  });

  it('a poster that fails to load leaves no empty box', () => {
    render(<EventDetailCard event={withPoster} />);
    fireEvent.error(screen.getByTestId('event-poster'));
    expect(screen.queryByTestId('event-poster')).toBeNull();
  });
});

describe('the poster on a list row', () => {
  it('fills the tile, and falls back to the emoji if it fails', () => {
    const { container } = render(
      <EventRow event={withPoster} locale="cs-CZ" t={t} selected={false} onClick={() => {}} />
    );
    const img = container.querySelector(`img[src="${POSTER}"]`)!;
    expect(img.getAttribute('loading')).toBe('lazy');
    fireEvent.error(img);
    expect(container.querySelector(`img[src="${POSTER}"]`)).toBeNull();
    expect(container.querySelector('img[src^="/emoji/"]')).toBeTruthy();
  });

  // The society badge wraps the tile in an inline span (RE-002). Inside it the
  // tile is no longer a flex item, so without `block` its 52px box collapsed
  // and the poster drew at full size across the list. happy-dom has no
  // layout, so the class is what can be asserted.
  it('keeps the tile a 52px block inside the badge wrapper', () => {
    const { container } = render(
      <EventRow
        event={withPoster}
        locale="cs-CZ"
        t={t}
        selected={false}
        onClick={() => {}}
        lead=""
      />
    );
    const tile = container.querySelector(`img[src="${POSTER}"]`)!.parentElement!;
    expect(tile.className).toMatch(/\bblock\b/);
    expect(tile.className).toContain('h-[52px]');
  });
});

// Elijah's review (RE-007): in the iPad rail, itself capped at 55vh, a 55vh
// poster left no room for "Do kalendáře" and "Více informací".
describe('the poster in the rail', () => {
  it('takes a third of the screen there, and 55% on a page of its own', () => {
    const { unmount } = render(<EventDetailCard event={withPoster} flush />);
    expect(screen.getByTestId('event-poster').className).toContain('max-h-[32vh]');
    unmount();
    render(<EventDetailCard event={withPoster} />);
    expect(screen.getByTestId('event-poster').className).toContain('max-h-[55vh]');
  });
});
