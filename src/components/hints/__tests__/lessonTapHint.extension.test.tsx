import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { IndexedDBService } from '../../../services/storage';
import { WeeklyCalendar } from '../../WeeklyCalendar';
import type { BlockLesson } from '../../../types/calendarTypes';
import type { HintsSlice } from '../../../store/slices/createHintsSlice';

vi.mock('../../../api/featureUsage', () => ({ trackFeatureSignal: vi.fn() }));
vi.mock('../../../hooks/ui/useIsMobile', () => ({ useIsMobile: () => false }));
vi.mock('../../SubjectFileDrawer', () => ({ SubjectFileDrawer: () => null }));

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

const day = (d: number) => ({
  weekday: '',
  day: String(d),
  month: '12',
  year: '2026',
  full: '',
});

vi.mock('../../WeeklyCalendar/useCalendarData', () => ({
  useCalendarData: () => ({
    weekDates: [7, 8, 9, 10, 11].map(day),
    lessonsByDay: [[], [lesson], [], [], []],
    holidaysByDay: [null, null, null, null, null],
    todayIndex: 0,
    showSkeleton: false,
    visibleDayCount: 5,
    visibleScheduleData: [lesson],
    isOutsideTeachingPeriod: false,
  }),
}));

/**
 * RE-009 variant A in the extension: the lesson bubble, "Klikni", replaced
 * the old pulsing dot (CalendarHint) and keeps its flag.
 */
const setUp = (hintSeen: HintsSlice['hintSeen']) =>
  useAppStore.setState({
    language: 'cz',
    isLanguageLoading: false,
    menu: [],
    mapEvents: [],
    hintSeen,
  } as never);

const bubble = () => screen.queryByTestId('lesson-tap-hint');

describe('extension week: the one-time lesson bubble', () => {
  beforeEach(() => {
    vi.spyOn(IndexedDBService, 'get').mockResolvedValue(undefined as never);
    vi.spyOn(IndexedDBService, 'set').mockResolvedValue(undefined as never);
  });

  it('says "Klikni" at the lesson, and the old dot is gone', () => {
    setUp({ calendar_event_click: false });
    render(<WeeklyCalendar countVisit={false} />);
    expect(bubble()?.textContent).toContain('Klikni na hodinu a uvidíš detail předmětu');
    expect(document.querySelector('[data-lesson-block="20261208:stat"]')).not.toBeNull();
    expect(document.querySelector('.animate-ping')).toBeNull();
  });

  it('a student who dismissed the old dot is not asked again', () => {
    setUp({ calendar_event_click: true });
    render(<WeeklyCalendar countVisit={false} />);
    expect(bubble()).toBeNull();
  });

  it('opening the lesson retires it', () => {
    setUp({ calendar_event_click: false });
    render(<WeeklyCalendar countVisit={false} />);
    const card = document.querySelector('[data-lesson-block="20261208:stat"]')!;
    fireEvent.click(card.firstElementChild!);
    expect(bubble()).toBeNull();
    expect(useAppStore.getState().hintSeen.calendar_event_click).toBe(true);
  });

  it('comes before the event bubble in the header', () => {
    setUp({ calendar_event_click: false, event_tap: false });
    useAppStore.setState({
      mapEvents: [
        {
          id: 'pdv',
          title: 'Pro Dobro Vánoc',
          date: '2026-12-09',
          societyId: 'nobody',
          organizerKey: 'mendelu',
          kind: 'event',
          category: 'party',
          emoji: '1f381',
        },
      ],
    } as never);
    render(<WeeklyCalendar countVisit={false} />);
    expect(bubble()).not.toBeNull();
    expect(screen.queryByTestId('event-tap-hint')).toBeNull();
    fireEvent.click(bubble()!);
    expect(screen.getByTestId('event-tap-hint')).toBeTruthy();
  });
});
