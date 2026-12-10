import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { EventVenueLine } from '../EventVenueLine';
import type { MapEvent } from '../../../types/events';

/**
 * A place in town on a card shown over the calendar (Dominik, 10. 12.: "how do
 * I get from here to where the event is on reIS's map?"). Its name shows the
 * event on reIS's map; the arrow beside it still starts navigation in Maps.
 * On the map's own card, which is already beside the pin, the name stays the
 * link to Maps.
 */
const svarak: MapEvent = {
  id: 'svarak',
  title: 'Svařák na podporu centra Tereza',
  url: '',
  date: '2026-12-15',
  endDate: null,
  time: '08:30',
  location: 'před Menzou X',
  imageUrl: null,
  organizerKey: 'af',
  societyId: 'usaf',
  coord: [16.6144, 49.2103],
  roomCode: null,
  venueKind: 'offcampus',
  category: 'party',
};

beforeEach(() =>
  useAppStore.setState({
    mapEvents: [svarak],
    mapSelection: null,
    activeBuildingId: null,
    adminConsoleOpen: false,
    language: 'cz',
  } as never)
);

describe('a place in town on a card over the calendar', () => {
  it('its name shows the event on reIS’s map', () => {
    const onShowMap = vi.fn();
    render(<EventVenueLine event={svarak} onShowMap={onShowMap} />);
    fireEvent.click(screen.getByRole('button', { name: /před Menzou X/ }));
    expect(onShowMap).toHaveBeenCalledOnce();
    expect(useAppStore.getState().mapSelection).toMatchObject({
      kind: 'event',
      event: { id: 'svarak' },
    });
  });

  it('the arrow beside it still opens Maps', () => {
    render(<EventVenueLine event={svarak} onShowMap={() => {}} />);
    expect(screen.getByRole('link', { name: 'Otevřít v mapách' }).getAttribute('href')).toContain(
      'google.com/maps'
    );
  });

  it('on the map’s own card the name stays the link to Maps', () => {
    render(<EventVenueLine event={svarak} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('link', { name: /před Menzou X/ })).toBeTruthy();
  });
});
