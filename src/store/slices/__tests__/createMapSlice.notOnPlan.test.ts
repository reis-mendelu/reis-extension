import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../../../api/campusMap', () => ({ fetchBuildingRooms: vi.fn() }));
vi.mock('../../../api/buildingModels', () => ({
  fetchBuildingModel: vi.fn().mockResolvedValue(null),
}));
vi.mock('../../../api/featureUsage', () => ({ trackFeatureSignal: vi.fn() }));
vi.mock('../../../utils/reportError', () => ({ logError: vi.fn() }));
import { trackFeatureSignal } from '../../../api/featureUsage';
import { useAppStore } from '../../useAppStore';

/**
 * `map_room_not_on_plan` (spec 2026-12-10): a LESSON's room that resolves to a
 * building or campus only, or to nothing. Room search calls the same action,
 * so only the lesson origin counts; an online room is not a miss.
 */
describe('map_room_not_on_plan', () => {
  beforeEach(() => vi.mocked(trackFeatureSignal).mockClear());
  const fired = () =>
    vi.mocked(trackFeatureSignal).mock.calls.filter(([s]) => s === 'map_room_not_on_plan').length;

  it.each([
    ['T18', 'a building only'],
    ['ZFAC1 (Led)', 'a campus only'],
    ['K01 (ČP II.)', 'nothing at all'],
  ])('counts a lesson room %s that resolves to %s', (code) => {
    useAppStore.getState().focusRoomByCode(code, { from: 'lesson' });
    expect(fired()).toBe(1);
  });

  it('does not count a lesson room with a floor plan', () => {
    useAppStore.getState().focusRoomByCode('Q01', { from: 'lesson' });
    expect(fired()).toBe(0);
  });

  it('does not count an online lesson', () => {
    useAppStore.getState().focusRoomByCode('B Virtuální 6', { from: 'lesson' });
    expect(fired()).toBe(0);
  });

  it('does not count the same miss from the map search (no origin)', () => {
    useAppStore.getState().focusRoomByCode('T18');
    useAppStore.getState().focusRoomByCode('K01 (ČP II.)');
    expect(trackFeatureSignal).not.toHaveBeenCalled();
  });
});
