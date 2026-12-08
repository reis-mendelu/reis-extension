/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useCalendarData } from '../useCalendarData';
import { useSchedule, useExams } from '../../../hooks/data';
import { useAppStore } from '../../../store/useAppStore';
import type { UseScheduleResult } from '../../../hooks/data/useSchedule';

// Mock the hooks
vi.mock('../../../hooks/data', () => ({
  useSchedule: vi.fn(),
  useExams: vi.fn(),
}));

vi.mock('../../../store/useAppStore', () => ({
  useAppStore: vi.fn(),
}));

// The days a visible society event starts on (RE-006); empty unless a test says.
let eventDays: ReadonlySet<string> = new Set();
vi.mock('../../../hooks/useEventStartDays', () => ({
  useEventStartDays: () => eventDays,
}));

// The store's clock, when a test moves it by hand; otherwise the system time.
let storeNow: Date | null = null;

describe('useCalendarData', () => {
  const mockInitialDate = new Date(2026, 1, 12); // Thursday, Feb 12, 2026

  beforeEach(() => {
    vi.clearAllMocks();
    storeNow = null;
    eventDays = new Set();

    // Default mock implementations
    vi.mocked(useSchedule).mockReturnValue({
      schedule: [],
      isLoaded: true,
      weekStart: null,
      status: 'success',
      isSyncing: false,
    } as UseScheduleResult);
    vi.mocked(useExams).mockReturnValue({
      exams: [],
      isLoaded: true,
      error: null,
      lastSync: null,
      retry: () => {},
    });
    vi.mocked(useAppStore).mockImplementation((selector: any) =>
      selector({
        language: 'cz',
        syncStatus: { handshakeDone: true, handshakeTimedOut: false, isSyncing: false },
        customEvents: [],
        hiddenItems: { events: [], courses: [] },
        teachingWeekData: null,
        // Read per call, so the weekend tests' setSystemTime reaches it.
        now: storeNow ?? new Date(),
      })
    );
  });

  it('should show skeleton when no data is loaded and status is not success', () => {
    vi.mocked(useSchedule).mockReturnValue({
      schedule: [],
      isLoaded: false,
      weekStart: null,
      status: 'loading',
      isSyncing: false,
    } as UseScheduleResult);
    vi.mocked(useExams).mockReturnValue({
      exams: [],
      isLoaded: false,
      error: null,
      lastSync: null,
      retry: () => {},
    });

    const { result } = renderHook(() => useCalendarData(mockInitialDate));
    expect(result.current.showSkeleton).toBe(true);
  });

  it('should NOT show skeleton when data is empty but already loaded successfully', () => {
    // This is the core of the fix: empty schedule + isLoaded should not show skeleton
    vi.mocked(useSchedule).mockReturnValue({
      schedule: [],
      isLoaded: true,
      weekStart: null,
      status: 'success',
      isSyncing: false,
    } as UseScheduleResult);
    vi.mocked(useExams).mockReturnValue({
      exams: [],
      isLoaded: true,
      error: null,
      lastSync: null,
      retry: () => {},
    });

    const { result } = renderHook(() => useCalendarData(mockInitialDate));
    expect(result.current.showSkeleton).toBe(false);
  });

  it('should NOT show skeleton when data is empty but we are re-fetching (status loading, but schedule exists)', () => {
    // Data exists from previous fetch
    vi.mocked(useSchedule).mockReturnValue({
      schedule: [
        {
          id: '1',
          date: '20260212',
          startTime: '10:00',
          endTime: '11:00',
          courseName: 'Test',
        } as any,
      ],
      isLoaded: true,
      weekStart: null,
      status: 'loading',
      isSyncing: false,
    } as UseScheduleResult);

    const { result } = renderHook(() => useCalendarData(mockInitialDate));
    expect(result.current.showSkeleton).toBe(false);
  });

  it('should properly group lessons by day', () => {
    const mockLessons = [
      {
        id: '1',
        date: '20260209',
        startTime: '08:00',
        endTime: '09:00',
        courseName: 'Monday Lesson',
      }, // Monday
      {
        id: '2',
        date: '20260212',
        startTime: '10:00',
        endTime: '11:00',
        courseName: 'Thursday Lesson',
      }, // Thursday
      {
        id: '3',
        date: '20260214',
        startTime: '12:00',
        endTime: '13:00',
        courseName: 'Saturday Lesson',
      }, // Saturday
    ];
    vi.mocked(useSchedule).mockReturnValue({
      schedule: mockLessons as any,
      isLoaded: true,
      weekStart: null,
      status: 'success',
      isSyncing: false,
    } as UseScheduleResult);

    const { result } = renderHook(() => useCalendarData(mockInitialDate));

    expect(result.current.weekDates).toHaveLength(7);
    expect(result.current.lessonsByDay).toHaveLength(7);
    expect(result.current.lessonsByDay[0]).toHaveLength(1); // Monday
    expect(result.current.lessonsByDay[3]).toHaveLength(1); // Thursday
    expect(result.current.lessonsByDay[5]).toHaveLength(1); // Saturday
    expect(result.current.lessonsByDay[0][0].courseName).toBe('Monday Lesson');
    expect(result.current.lessonsByDay[3][0].courseName).toBe('Thursday Lesson');
    expect(result.current.lessonsByDay[5][0].courseName).toBe('Saturday Lesson');
  });

  // Combined-study (dálkové) cohorts are taught on Saturdays. The desktop grid
  // was a fixed Mon–Fri, so those lessons were grouped into `lessonsByDay[5]`
  // and then never rendered — a dálkař saw a blank week with the "empty week"
  // overlay painted over it. The grid now grows a column only when the weekend
  // actually holds something, so the ordinary Mon–Fri week stays five columns.
  describe('visibleDayCount', () => {
    const lessonOn = (date: string, courseName: string) =>
      ({ id: date, date, startTime: '12:00', endTime: '13:00', courseName }) as any;

    const withSchedule = (lessons: unknown[]) =>
      vi.mocked(useSchedule).mockReturnValue({
        schedule: lessons as any,
        isLoaded: true,
        weekStart: null,
        status: 'success',
        isSyncing: false,
      } as UseScheduleResult);

    it('stays five for a week that holds nothing at the weekend', () => {
      withSchedule([lessonOn('20260212', 'Thursday Lesson')]);
      const { result } = renderHook(() => useCalendarData(mockInitialDate));
      expect(result.current.visibleDayCount).toBe(5);
    });

    it('stays five when the week is empty', () => {
      withSchedule([]);
      const { result } = renderHook(() => useCalendarData(mockInitialDate));
      expect(result.current.visibleDayCount).toBe(5);
    });

    it('grows to six for a Saturday lesson, and that lesson counts as content', () => {
      withSchedule([lessonOn('20260214', 'Saturday Lesson')]);
      const { result } = renderHook(() => useCalendarData(mockInitialDate));
      expect(result.current.visibleDayCount).toBe(6);
      // The negative control: with a fixed Mon–Fri slice this was 0, which is
      // what painted "empty week" over a day that had a lesson in it.
      expect(result.current.visibleScheduleData).toHaveLength(1);
      expect(result.current.visibleScheduleData[0].courseName).toBe('Saturday Lesson');
    });

    it('grows to seven for a Sunday lesson, so no visible column is skipped', () => {
      withSchedule([lessonOn('20260215', 'Sunday Lesson')]);
      const { result } = renderHook(() => useCalendarData(mockInitialDate));
      expect(result.current.visibleDayCount).toBe(7);
    });

    // RE-006 (review of #846): the event's emoji goes under that day in the
    // header, so a student never taught at weekends still gets the column.
    it('grows for a society event that starts on the weekend', () => {
      withSchedule([]);
      eventDays = new Set(['2026-02-14']);
      expect(
        renderHook(() => useCalendarData(mockInitialDate)).result.current.visibleDayCount
      ).toBe(6);
      eventDays = new Set(['2026-02-15']);
      expect(
        renderHook(() => useCalendarData(mockInitialDate)).result.current.visibleDayCount
      ).toBe(7);
      // Another week's weekend event widens nothing here.
      eventDays = new Set(['2026-02-21']);
      expect(
        renderHook(() => useCalendarData(mockInitialDate)).result.current.visibleDayCount
      ).toBe(5);
    });

    it('counts a weekend custom event too, not just lessons', () => {
      withSchedule([]);
      vi.mocked(useAppStore).mockImplementation((selector: any) =>
        selector({
          language: 'cz',
          syncStatus: { handshakeDone: true, handshakeTimedOut: false, isSyncing: false },
          customEvents: [
            {
              id: 'c1',
              date: '20260214',
              startTime: '09:00',
              endTime: '10:00',
              title: 'Study jam',
            },
          ],
          hiddenItems: { events: [], courses: [] },
          teachingWeekData: null,
          now: new Date(),
        })
      );
      const { result } = renderHook(() => useCalendarData(mockInitialDate));
      expect(result.current.visibleDayCount).toBe(6);
    });

    it('does not grow a column for a hidden Saturday lesson', () => {
      withSchedule([lessonOn('20260214', 'Saturday Lesson')]);
      vi.mocked(useAppStore).mockImplementation((selector: any) =>
        selector({
          language: 'cz',
          syncStatus: { handshakeDone: true, handshakeTimedOut: false, isSyncing: false },
          customEvents: [],
          hiddenItems: { events: [{ id: '20260214', date: '20260214' }], courses: [] },
          teachingWeekData: null,
          now: new Date(),
        })
      );
      const { result } = renderHook(() => useCalendarData(mockInitialDate));
      expect(result.current.visibleDayCount).toBe(5);
    });

    /**
     * Today always has a column, as it always has a chip on the phone: on a
     * lesson-free Saturday the grid used to stop at Friday, so nothing on
     * screen said which day it was.
     */
    describe('when today is a weekend day', () => {
      afterEach(() => vi.useRealTimers());
      const today = (d: Date) => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(d);
      };

      it('grows to six on a lesson-free Saturday in its own week', () => {
        today(new Date(2026, 1, 14, 16, 0)); // Saturday of the Feb 9–15 week
        withSchedule([lessonOn('20260212', 'Thursday Lesson')]);
        const { result } = renderHook(() => useCalendarData(mockInitialDate));
        expect(result.current.todayIndex).toBe(5);
        expect(result.current.visibleDayCount).toBe(6);
      });

      it('grows to seven on a Sunday, contiguous like the lesson rule', () => {
        today(new Date(2026, 1, 15, 10, 0));
        withSchedule([]);
        const { result } = renderHook(() => useCalendarData(mockInitialDate));
        expect(result.current.visibleDayCount).toBe(7);
      });

      it('leaves another week at five', () => {
        today(new Date(2026, 1, 21, 10, 0)); // the following Saturday
        withSchedule([]);
        const { result } = renderHook(() => useCalendarData(mockInitialDate));
        expect(result.current.visibleDayCount).toBe(5);
      });

      /**
       * The Sprint 12 report ("the 9th of October gets highlighted as the
       * current day … returning to today highlights Friday") is the phone's
       * `stepWeek` clamp. The grid has no selected day to clamp: on Saturday
       * 3 October it opens on 5–11 October with nothing marked, and paging
       * back marks Saturday 3, not a Friday.
       */
      /**
       * A calendar left open across midnight. `todayIndex` was memoized on the
       * week alone and read `new Date()` inside, so on a Friday-night tab the
       * grid stayed at five columns into Saturday. It follows the store's
       * clock now, which the pulse advances.
       */
      it('widens to Saturday when the store clock crosses Friday midnight', () => {
        storeNow = new Date(2026, 1, 13, 23, 59); // Friday of the Feb 9–15 week
        withSchedule([]);
        const { result, rerender } = renderHook(() => useCalendarData(mockInitialDate));
        expect(result.current.todayIndex).toBe(4);
        expect(result.current.visibleDayCount).toBe(5);
        storeNow = new Date(2026, 1, 14, 0, 1);
        rerender();
        expect(result.current.todayIndex).toBe(5);
        expect(result.current.visibleDayCount).toBe(6);
      });

      it('marks no Friday in the next week, and Saturday 3 October in its own', () => {
        today(new Date(2026, 9, 3, 16, 0));
        withSchedule([]);
        const next = renderHook(() => useCalendarData(new Date(2026, 9, 5)));
        expect(next.result.current.todayIndex).toBe(-1);
        const own = renderHook(() => useCalendarData(new Date(2026, 8, 28)));
        expect(own.result.current.todayIndex).toBe(5);
      });
    });
  });

  it('should update localization when language changes', () => {
    // Start with CZ
    vi.mocked(useAppStore).mockImplementation((selector: any) =>
      selector({
        language: 'cz',
        syncStatus: { handshakeDone: true, handshakeTimedOut: false, isSyncing: false },
        customEvents: [],
        hiddenItems: { events: [], courses: [] },
        teachingWeekData: null,
        now: new Date(),
      })
    );
    const { result, rerender } = renderHook(() => useCalendarData(mockInitialDate));
    expect(result.current.weekDates[0].weekday).toBe('po'); // Short for Pondělí

    // Switch to EN
    vi.mocked(useAppStore).mockImplementation((selector: any) =>
      selector({
        language: 'en',
        syncStatus: { handshakeDone: true, handshakeTimedOut: false, isSyncing: false },
        customEvents: [],
        hiddenItems: { events: [], courses: [] },
        teachingWeekData: null,
        now: new Date(),
      })
    );
    rerender();
    expect(result.current.weekDates[0].weekday).toBe('Mon');
  });
});

describe('useCalendarData exam duration', () => {
  const thursdayFeb12 = new Date(2026, 1, 12);

  const examWith = (durationMinutes?: number) => [
    {
      version: 1 as const,
      id: 'SUB',
      name: 'Hospodářská politika',
      code: 'EBC-HP',
      sections: [
        {
          id: 'sec-1',
          name: 'zkouška',
          type: 'zkouška',
          status: 'registered' as const,
          registeredTerm: {
            id: '339715',
            date: '12.02.2026',
            time: '09:45',
            room: '5.28',
            teacher: 'Ing. Jan Novák, Ph.D.',
            ...(durationMinutes !== undefined ? { durationMinutes } : {}),
          },
          terms: [],
        },
      ],
    },
  ];

  const renderWithExam = (durationMinutes?: number) => {
    vi.clearAllMocks();
    vi.mocked(useSchedule).mockReturnValue({
      schedule: [],
      isLoaded: true,
      weekStart: null,
      status: 'success',
      isSyncing: false,
    } as UseScheduleResult);
    vi.mocked(useExams).mockReturnValue({
      exams: examWith(durationMinutes) as any,
      isLoaded: true,
      error: null,
      lastSync: null,
      retry: () => {},
    });
    vi.mocked(useAppStore).mockImplementation((selector: any) =>
      selector({
        language: 'cz',
        syncStatus: { handshakeDone: true, handshakeTimedOut: false, isSyncing: false },
        customEvents: [],
        hiddenItems: { events: [], courses: [] },
        teachingWeekData: null,
        now: new Date(),
      })
    );
    const { result } = renderHook(() => useCalendarData(thursdayFeb12));
    return result.current.scheduleData.find((l: any) => l.isExam);
  };

  it('ends a 10-minute oral exam at 09:55, not 11:15', () => {
    const exam = renderWithExam(10);
    expect(exam?.startTime).toBe('09:45');
    expect(exam?.endTime).toBe('09:55');
  });

  it('honours a longer written exam', () => {
    expect(renderWithExam(180)?.endTime).toBe('12:45');
  });

  it('falls back to 90 minutes when IS published no duration', () => {
    expect(renderWithExam(undefined)?.endTime).toBe('11:15');
  });
});
