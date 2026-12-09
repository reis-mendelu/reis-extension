import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { createRef } from 'react';
import { useAppStore } from '../../../store/useAppStore';
import { IndexedDBService } from '../../../services/storage';
import { WeekBody } from '../../mobile/screens/calendar/WeekBody';
import type { BlockLesson } from '../../../types/calendarTypes';
import type { MapEvent } from '../../../types/events';
import type { HintsSlice } from '../../../store/slices/createHintsSlice';

vi.mock('../../../api/featureUsage', () => ({ trackFeatureSignal: vi.fn() }));

/**
 * RE-009 variant A on the phone and iPad: a one-time bubble at a lesson in
 * Týden, "Klepni na hodinu a uvidíš detail předmětu", BEFORE the event one
 * (Dominik, 9 Dec: a seminar matters more to a student than a party).
 */
const lesson = {
  id: 'stat',
  date: '20261208',
  startTime: '08:00',
  endTime: '09:50',
  courseCode: 'EBC-STA',
  courseName: 'Statistika',
  room: 'Q15',
  roomStructured: { name: 'Q15', id: '' },
  teachers: [],
  isSeminar: 'false',
} as unknown as BlockLesson;

const event = {
  id: 'pdv',
  title: 'Pro Dobro Vánoc',
  date: '2026-12-09',
  societyId: 'nobody',
  organizerKey: 'mendelu',
  kind: 'event',
  category: 'party',
  emoji: '1f381',
} as unknown as MapEvent;

const setUp = (hintSeen: HintsSlice['hintSeen'], mapEvents: MapEvent[] = []) =>
  useAppStore.setState({
    language: 'cz',
    mapEvents,
    mobileSheets: [],
    mobileCalendarView: 'week',
    hintSeen,
    now: new Date('2026-12-07T09:00:00'),
  } as never);

const renderWeek = () =>
  render(
    <WeekBody
      lessons={[lesson]}
      selectedIso="2026-12-08"
      lessonDates={new Set()}
      nowNext={null}
      onRoute={() => {}}
      onSelectDay={() => {}}
      pullSurfaceRef={createRef()}
    />
  );

const bubble = () => screen.queryByTestId('lesson-tap-hint');

describe('Týden: the one-time lesson bubble', () => {
  beforeEach(() => {
    vi.spyOn(IndexedDBService, 'get').mockResolvedValue(undefined as never);
    vi.spyOn(IndexedDBService, 'set').mockResolvedValue(undefined as never);
  });

  it('points at a lesson with the text Elijah chose', () => {
    setUp({ calendar_event_click: false });
    renderWeek();
    expect(bubble()?.textContent).toContain('Klepni na hodinu a uvidíš detail předmětu');
    expect(document.querySelector('[data-lesson-block="20261208:stat"]')).not.toBeNull();
  });

  it('comes first: the event bubble waits until it is done with', () => {
    setUp({ calendar_event_click: false, event_tap: false }, [event]);
    renderWeek();
    expect(bubble()).not.toBeNull();
    expect(screen.queryByTestId('event-tap-hint')).toBeNull();
    // Closing the first brings the second.
    fireEvent.click(bubble()!);
    expect(screen.getByTestId('event-tap-hint')).toBeTruthy();
  });

  it('the event bubble waits too while the lesson flag is not read, so the two never flash together', () => {
    setUp({ event_tap: false }, [event]);
    renderWeek();
    expect(screen.queryByTestId('event-tap-hint')).toBeNull();
  });

  it('a week with no lesson to point at does not hold the event bubble back', () => {
    setUp({ event_tap: false }, [event]);
    render(
      <WeekBody
        lessons={[]}
        selectedIso="2026-12-08"
        lessonDates={new Set()}
        nowNext={null}
        onRoute={() => {}}
        onSelectDay={() => {}}
        pullSurfaceRef={createRef()}
      />
    );
    expect(screen.getByTestId('event-tap-hint')).toBeTruthy();
  });

  it('goes for good when the student taps it', () => {
    setUp({ calendar_event_click: false });
    renderWeek();
    fireEvent.click(bubble()!);
    expect(bubble()).toBeNull();
    expect(useAppStore.getState().hintSeen.calendar_event_click).toBe(true);
    expect(IndexedDBService.set).toHaveBeenCalledWith(
      'meta',
      'hint_seen_calendar_event_click',
      true
    );
  });

  it('goes for good when the student opens a lesson, which is what it says', () => {
    setUp({ calendar_event_click: false });
    renderWeek();
    fireEvent.click(document.querySelector('[data-lesson-block="20261208:stat"]')!);
    expect(bubble()).toBeNull();
    expect(useAppStore.getState().hintSeen.calendar_event_click).toBe(true);
  });

  it('never shows once seen, nor before the flag is read', () => {
    setUp({ calendar_event_click: true });
    renderWeek();
    expect(bubble()).toBeNull();
    setUp({});
    renderWeek();
    expect(bubble()).toBeNull();
  });
});
