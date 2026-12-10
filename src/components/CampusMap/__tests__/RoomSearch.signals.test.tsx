import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('../../../api/featureUsage', () => ({ trackFeatureSignal: vi.fn() }));
import { trackFeatureSignal } from '../../../api/featureUsage';
import { RoomSearch } from '../RoomSearch';
import { useAppStore } from '../../../store/useAppStore';

/** The extension map's search (spec 2026-12-10): a room hit is a search, never a lesson. */
describe('RoomSearch counter', () => {
  it('counts map_room_searched on a room, with no lesson origin', () => {
    const focusRoomByCode = vi.fn();
    useAppStore.setState({
      language: 'cz',
      focusRoomByCode,
      setMapSearchQuery: vi.fn(),
      mapSearchQuery: 'Q01',
      mapSearchResults: [
        {
          kind: 'roomRef',
          entry: { code: 'Q01', name: 'Q01', buildingId: 1, floorId: 1, floorLevel: 1, placeId: 1 },
        },
      ],
    } as never);
    render(<RoomSearch />);
    fireEvent.click(screen.getByRole('button', { name: /Q01/ }));
    expect(focusRoomByCode).toHaveBeenCalledWith('Q01');
    expect(vi.mocked(trackFeatureSignal).mock.calls.map(([s]) => s)).toEqual(['map_room_searched']);
  });
});
