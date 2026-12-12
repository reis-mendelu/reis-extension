import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { EventVenueLine } from '../EventVenueLine';
import type { MapEvent } from '../../../types/events';

/**
 * A place in town on a card shown over the calendar (Dominik, 10. 12.: "how do
 * I get from here to where the event is on reIS's map?"). Its name shows the
 * event on reIS's map, and nothing there leaves for Maps (Dominik, 12. 12.: the
 * map first). On the map's own card the name is plain text and one explicit
 * "Otevřít v mapách" button is the only way to Maps.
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

  it('has no arrow to Maps: the map comes first', () => {
    render(<EventVenueLine event={svarak} onShowMap={() => {}} />);
    expect(screen.queryByRole('link')).toBeNull();
  });
});

describe('a place in town on the map’s own card', () => {
  it('names the place as plain text, not a link', () => {
    render(<EventVenueLine event={svarak} />);
    expect(screen.getByText('před Menzou X').closest('a')).toBeNull();
  });

  it('has one explicit “Otevřít v mapách” button to Maps', () => {
    render(<EventVenueLine event={svarak} />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]!.textContent).toContain('Otevřít v mapách');
    expect(links[0]!.getAttribute('href')).toContain('google.com/maps');
  });

  it('a hand-dropped pin with no name still gets the button and no empty name row', () => {
    render(<EventVenueLine event={{ ...svarak, location: null }} />);
    expect(screen.getByRole('link', { name: /Otevřít v mapách/ })).toBeTruthy();
    expect(screen.getAllByText(/Otevřít v mapách/)).toHaveLength(1);
  });
});
