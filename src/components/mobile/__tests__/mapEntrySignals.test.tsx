import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, renderHook } from '@testing-library/react';

vi.mock('../../../api/featureUsage', () => ({ trackFeatureSignal: vi.fn() }));
import { trackFeatureSignal } from '../../../api/featureUsage';
import { BottomNav } from '../nav/BottomNav';
import { useShowLessonOnMap } from '../screens/calendar/useShowLessonOnMap';
import { useAppStore } from '../../../store/useAppStore';
import { makeLesson } from '../../../test/fixtures/lesson';

/**
 * The phone's ways onto the map (spec 2026-12-10), each counted at its entry
 * and only there: a tab tap is not a lesson, a lesson is not a search.
 */
const calls = () => vi.mocked(trackFeatureSignal).mock.calls.map(([s]) => s);

describe('map entry counters on the phone', () => {
  beforeEach(() => {
    vi.mocked(trackFeatureSignal).mockClear();
    useAppStore.setState({ mobileTab: 'calendar', language: 'cz', keyboardOpen: false });
  });

  it('the map tab counts map_from_tab; another tab counts nothing', () => {
    render(<BottomNav />);
    fireEvent.click(screen.getByRole('button', { name: 'Zkoušky' }));
    expect(calls()).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Mapa' }));
    expect(calls()).toEqual(['map_from_tab']);
  });

  it("a lesson's pin counts map_from_lesson and asks for its room as a lesson", () => {
    const focusRoomByCode = vi.fn();
    useAppStore.setState({ focusRoomByCode } as never);
    const { result } = renderHook(() => useShowLessonOnMap());
    result.current(makeLesson({ room: 'T18' }));
    expect(calls()).toEqual(['map_from_lesson']);
    expect(focusRoomByCode).toHaveBeenCalledWith('T18', { from: 'lesson' });
    expect(useAppStore.getState().mobileTab).toBe('map');
  });
});
