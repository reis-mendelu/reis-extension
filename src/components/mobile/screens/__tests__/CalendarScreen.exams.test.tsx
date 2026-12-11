import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { CalendarScreen } from '../CalendarScreen';
import { useAppStore } from '../../../../store/useAppStore';

/**
 * A registered exam is on the phone's calendar, in Den and in Týden, as it is
 * on the extension's week grid. The phone built its day from the timetable and
 * the student's own events only, so an exam the student had signed up for was
 * on the Zkoušky tab and nowhere in Kalendář.
 */
describe('CalendarScreen — registered exams', () => {
  const exams = [
    {
      version: 1,
      id: 'MAT',
      name: 'Matematika',
      code: 'EBC-MT',
      sections: [
        {
          id: 'sec-1',
          name: 'zkouška',
          type: 'zkouška',
          status: 'registered',
          registeredTerm: { id: 't1', date: '14.12.2026', time: '09:00', room: 'Q01' },
          terms: [],
        },
      ],
    },
  ];

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-11T10:00:00'));
    useAppStore.setState({
      now: new Date('2026-12-11T10:00:00'),
      language: 'cz',
      mobileSelectedDayIso: '2026-12-14',
      mobileSheets: [],
      mobileTab: 'calendar',
      mobileCalendarView: 'day',
      schedule: { data: [], status: 'success' },
      exams: { data: exams, status: 'success', error: null },
      customEvents: [],
      hiddenItems: { courses: [], events: [] },
      teachingWeekData: null,
      firstSyncSettled: true,
      syncLoaded: { schedule: true },
      syncStatus: {
        isSyncing: false,
        lastSync: null,
        error: null,
        handshakeDone: true,
        handshakeTimedOut: false,
      },
    } as never);
  });
  afterEach(() => vi.useRealTimers());

  it('shows the exam on its day in Den', () => {
    render(<CalendarScreen />);
    const agenda = screen.getByTestId('day-agenda');
    expect(within(agenda).getByText(/Matematika/)).toBeTruthy();
    expect(within(agenda).getByText(/09:00 – 10:30/)).toBeTruthy();
  });

  it('shows the exam in its day column in Týden', () => {
    useAppStore.setState({ mobileCalendarView: 'week' } as never);
    render(<CalendarScreen />);
    const monday = screen.getByTestId('week-grid').querySelector('[data-day-iso="2026-12-14"]');
    expect(monday).toBeTruthy();
    expect(within(monday as HTMLElement).getByText(/Matematika/)).toBeTruthy();
  });
});
