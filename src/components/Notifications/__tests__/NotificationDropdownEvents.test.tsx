import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { novinkyOf } from './novinkyProp';
import { NotificationDropdown } from '../NotificationDropdown';
import { useAppStore } from '../../../store/useAppStore';
import { openExternal } from '../../../mobile/openExternal';
import type { SpolekNotification } from '../../../services/spolky';

vi.mock('../../../services/spolky', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/spolky')>()),
  trackNotificationClick: vi.fn(),
}));
vi.mock('../../../mobile/openExternal', () => ({ openExternal: vi.fn() }));

const notification = {
  id: 'n1',
  associationId: 'admin',
  title: 'City Game',
  expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
} as SpolekNotification;

const event = {
  id: 'n1',
  title: 'City Game',
  url: '',
  date: '2026-09-24',
  endDate: null,
  time: '18:00',
  location: 'Náměstí Svobody',
  imageUrl: null,
  organizerKey: 'esn',
  societyId: 'esn',
  coord: [16.61, 49.21] as [number, number],
  roomCode: null,
  venueKind: 'offcampus',
  category: 'party',
};

function renderDropdown(n: SpolekNotification, extra: { onClose?: () => void } = {}) {
  const onShowMap = vi.fn();
  const onClose = extra.onClose ?? vi.fn();
  render(
    <NotificationDropdown
      novinky={novinkyOf({ notifications: [n], alerts: [], markVisible: vi.fn() })}
      onClose={onClose}
      onShowMap={onShowMap}
      dropdownRef={createRef<HTMLDivElement>()}
    />
  );
  return { onShowMap, onClose };
}

/**
 * The extension's dropdown gated the whole click on `link`, the event's
 * optional URL — which most society events do not set. So a notification the
 * phone opens on the map was, in the extension, a disabled row with no chevron:
 * #254 fixed the phone's sheet and left this surface as it was.
 */
describe('NotificationDropdown event notifications', () => {
  beforeEach(() => {
    vi.mocked(openExternal).mockClear();
    useAppStore.setState({
      language: 'cz',
      mapEvents: [event],
      mapEventsLoaded: true,
      mapSelection: null,
      adminConsoleOpen: false,
    } as never);
  });

  it('renders a linkless event as interactive', () => {
    renderDropdown(notification);
    const row = screen.getByText('City Game').closest('button');
    expect(row).not.toBeNull();
    expect(row).not.toBeDisabled();
  });

  it('opens a linkless event on the map and closes the dropdown', () => {
    const { onShowMap, onClose } = renderDropdown(notification);
    fireEvent.click(screen.getByText('City Game'));
    expect(onShowMap).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
    expect(useAppStore.getState().mapSelection).toMatchObject({
      kind: 'event',
      event: { id: 'n1' },
    });
  });

  it('waits for the map feed rather than treating the row as dead', async () => {
    const loadMapEvents = vi.fn(async () => {
      useAppStore.setState({ mapEvents: [event], mapEventsLoaded: true } as never);
    });
    useAppStore.setState({ mapEvents: [], mapEventsLoaded: false, loadMapEvents } as never);
    const { onShowMap } = renderDropdown(notification);
    fireEvent.click(screen.getByText('City Game'));
    await waitFor(() => expect(onShowMap).toHaveBeenCalled());
    expect(loadMapEvents).toHaveBeenCalled();
  });

  // The card wins even when the author set a link: the card carries the RSVP
  // and the venue, and the link is its button. Jumping straight to the link
  // cost every linked event its RSVPs.
  it('opens the card even where the author set a link', async () => {
    const { onShowMap } = renderDropdown({ ...notification, link: 'https://example.com/game' });
    fireEvent.click(screen.getByText('City Game'));
    await waitFor(() => expect(onShowMap).toHaveBeenCalled());
    expect(openExternal).not.toHaveBeenCalled();
    expect(useAppStore.getState().mapSelection).toMatchObject({
      kind: 'event',
      event: { id: 'n1' },
    });
  });

  it('falls back to the link when the row is no event on the map', async () => {
    useAppStore.setState({ mapEvents: [], mapEventsLoaded: true } as never);
    const { onShowMap } = renderDropdown({ ...notification, link: 'https://example.com/game' });
    fireEvent.click(screen.getByText('City Game'));
    await waitFor(() => expect(openExternal).toHaveBeenCalledWith('https://example.com/game'));
    expect(onShowMap).not.toHaveBeenCalled();
  });

  it('stays inert when neither a link nor a map event exists', () => {
    useAppStore.setState({ mapEvents: [], mapEventsLoaded: true } as never);
    const { onShowMap } = renderDropdown(notification);
    // Nothing to open: the row is not a control at all.
    expect(screen.getByText('City Game').closest('button')).toBeNull();
    fireEvent.click(screen.getByText('City Game'));
    expect(onShowMap).not.toHaveBeenCalled();
  });
});
