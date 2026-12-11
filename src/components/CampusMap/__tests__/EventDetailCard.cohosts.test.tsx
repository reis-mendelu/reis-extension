import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { EventDetailCard } from '../EventDetailCard';
import { neutralSociety } from '../../../utils/societies/resolveSociety';
import type { MapEvent } from '../../../types/events';

const ev: MapEvent = {
  id: 'e1',
  title: 'Svařák na podporu centra Tereza',
  url: '',
  date: '2026-12-15',
  endDate: null,
  time: '08:30',
  location: 'před Menzou X',
  imageUrl: null,
  organizerKey: 'af',
  societyId: 'usaf',
  coord: [16.6, 49.2],
  roomCode: null,
  venueKind: 'offcampus',
  category: 'social',
};
const initial = useAppStore.getState().societies;

describe('EventDetailCard, an event two societies posted', () => {
  beforeEach(() => {
    useAppStore.setState({
      societies: {
        ...initial,
        usaf: { ...neutralSociety('usaf'), name: 'Spolek USAF', shortName: 'USAF' },
        ldf: {
          ...neutralSociety('ldf'),
          name: 'SPLDF – Spolek posluchačů LDF',
          shortName: 'SPLDF',
        },
      },
      language: 'cz',
    });
  });

  it('names both hosts and shows the second logo', () => {
    render(<EventDetailCard event={{ ...ev, coHostIds: ['ldf'] }} />);
    // Short names: the long one would push the second host off the line.
    expect(screen.getByText(/USAF a SPLDF/)).toBeTruthy();
    expect(screen.getByTestId('event-cohost-logo')).toBeTruthy();
  });

  it('one host: no second logo', () => {
    render(<EventDetailCard event={ev} />);
    expect(screen.queryByTestId('event-cohost-logo')).toBeNull();
    expect(screen.queryByText(/ a SPLDF/)).toBeNull();
    expect(screen.getByText(/Spolek USAF/)).toBeTruthy();
  });

  it('a co-host the catalog does not know is left out', () => {
    render(<EventDetailCard event={{ ...ev, coHostIds: ['gone'] }} />);
    expect(screen.queryByTestId('event-cohost-logo')).toBeNull();
  });
});
