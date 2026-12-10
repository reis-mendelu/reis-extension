import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { CalendarScreen } from '../CalendarScreen';
import { useAppStore } from '../../../../store/useAppStore';

/**
 * The week grid: the whole week at a glance, a column per day the strip shows,
 * lessons as blocks. Approved from mockups on 2026-10-03 — what a block says
 * is the subject's NAME and its room ("nobody cares about the code").
 */
describe('CalendarScreen — week view', () => {
  const base = {
    courseId: '',
    roomStructured: { name: '', id: '' },
    teachers: [],
    periodId: '',
    studyId: '',
    campus: '',
    isDefaultCampus: 'true',
    facultyCode: '',
    isSeminar: 'false',
    isConsultation: 'false',
  };
  const java = {
    ...base,
    id: 'pj',
    date: '20261007',
    startTime: '15:00',
    endTime: '16:50',
    courseName: 'Programovací jazyk Java',
    courseCode: 'EBC-PJ',
    room: 'Q07',
  };
  const economics = {
    ...base,
    id: 'pe',
    date: '20261006',
    startTime: '07:00',
    endTime: '08:50',
    courseName: 'Podniková ekonomika 1',
    courseCode: 'EBC-PE',
    room: 'Q01',
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-07T10:00:00'));
    useAppStore.setState({
      // The store's clock is a singleton the DayChips today mark reads; set it
      // with the system time so no test inherits another's day.
      now: new Date('2026-10-07T10:00:00'),
      language: 'cz',
      mobileSelectedDayIso: '2026-10-07',
      mobileSheets: [],
      mobileTab: 'calendar',
      mobileCalendarView: 'day',
      schedule: { data: [java, economics], status: 'success' },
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

  /**
   * Saturday 3 October 2026: the arrow took the week view to Friday 9, drew
   * it as the strip's only pill, and the student read it as today. The week
   * view marks today and nothing else; the arrow back lands on today.
   */
  it('marks only today in the week view, and the arrow back lands on it', () => {
    vi.setSystemTime(new Date('2026-10-03T16:00:00'));
    useAppStore.setState({
      now: new Date('2026-10-03T16:00:00'),
      mobileSelectedDayIso: null,
      mobileCalendarView: 'week',
    } as never);
    render(<CalendarScreen />);
    const strip = screen.getByTestId('day-strip');
    const pills = () => strip.querySelectorAll('button[class*="bg-primary/15"]');

    fireEvent.click(screen.getByRole('button', { name: 'Další týden' }));
    expect(useAppStore.getState().mobileSelectedDayIso).toBe('2026-10-09');
    expect(pills()).toHaveLength(0);
    // The grid shows the lessons; the strip's dots would only repeat it.
    expect(within(strip).queryAllByTestId('day-chip-lessons')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Předchozí týden' }));
    expect(useAppStore.getState().mobileSelectedDayIso).toBe('2026-10-03');
    expect(within(strip).getByRole('button', { name: /\b3\b/ })).toHaveAttribute(
      'aria-current',
      'date'
    );
    expect(pills()).toHaveLength(0);
  });

  // Spec 2026-10-30: #493's switch is back on the calendar in both views —
  // hidden in Nastavení (#528), nobody found Týden.
  it('carries the Den/Týden switch in both views', () => {
    const { unmount } = render(<CalendarScreen />);
    expect(screen.getByRole('group', { name: 'Zobrazení kalendáře' })).toBeTruthy();
    unmount();
    useAppStore.setState({ mobileCalendarView: 'week' } as never);
    render(<CalendarScreen />);
    expect(screen.getByRole('group', { name: 'Zobrazení kalendáře' })).toBeTruthy();
  });

  it('switching remembers the view', () => {
    render(<CalendarScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Týden' }));
    expect(useAppStore.getState().mobileCalendarView).toBe('week');
    expect(screen.getByTestId('week-grid')).toBeTruthy();
  });

  it('shows the whole week: a lesson on another day is on screen', () => {
    useAppStore.setState({ mobileCalendarView: 'week' } as never);
    render(<CalendarScreen />);
    expect(screen.getByText('Podniková ekonomika 1')).toBeTruthy();
    expect(screen.getByText('Programovací jazyk Java')).toBeTruthy();
  });

  it('a block says the subject name and the room, not the code', () => {
    useAppStore.setState({ mobileCalendarView: 'week' } as never);
    render(<CalendarScreen />);
    const block = screen.getByRole('button', { name: /Programovací jazyk Java/ });
    expect(within(block).getByText('Q07')).toBeTruthy();
    expect(within(block).queryByText('EBC-PJ')).toBeNull();
  });

  it('tapping a block opens the subject, as an agenda row does', () => {
    useAppStore.setState({ mobileCalendarView: 'week' } as never);
    render(<CalendarScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Programovací jazyk Java/ }));
    expect(useAppStore.getState().mobileSheets.at(-1)).toMatchObject({
      kind: 'subjectDrawer',
      courseCode: 'EBC-PJ',
    });
  });

  /**
   * RE-009 (Elijah, 8 December 2026) replaces spec 2026-10-30's decision 4: a
   * tap on a day in Týden no longer opens it in Den. A day with events opens
   * them; a day without does nothing. Den is the bottom switch's (and the
   * spread's) alone.
   */
  it('tapping a day without events stays in Týden', () => {
    useAppStore.setState({ mobileCalendarView: 'week' } as never);
    render(<CalendarScreen />);
    const chip = within(screen.getByTestId('day-strip')).getByRole('button', { name: /Út 6/ });
    fireEvent.click(chip);
    expect(useAppStore.getState().mobileCalendarView).toBe('week');
    expect(useAppStore.getState().mobileSelectedDayIso).not.toBe('2026-10-06');
    // Út 6 has a lesson but no society event: it opens nothing either.
    expect(useAppStore.getState().mobileSheets).toEqual([]);
  });

  it('the week view is titled with the week the strip shows', () => {
    useAppStore.setState({ mobileCalendarView: 'week' } as never);
    render(<CalendarScreen />);
    expect(screen.getByText('5.–9. 10.')).toBeInTheDocument();
  });

  // The way back is about the WEEK in Týden: a week holding today is home.
  it('offers the way back only in a week without today', () => {
    useAppStore.setState({ mobileCalendarView: 'week' } as never);
    const { unmount } = render(<CalendarScreen />);
    expect(screen.queryByLabelText(/Zpět na dnešek/)).toBeNull();
    unmount();
    useAppStore.setState({ mobileSelectedDayIso: '2026-10-14' } as never);
    render(<CalendarScreen />);
    expect(screen.getByText('12.–16. 10.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Zpět na dnešek/)).toBeInTheDocument();
  });

  // Decision 8: the running lesson, its room and Trasa sit above the grid, and
  // only while a lesson is running — Den's card rule.
  it('shows the Teď strip above the grid while a lesson runs', () => {
    vi.setSystemTime(new Date('2026-10-07T15:30:00'));
    useAppStore.setState({ mobileCalendarView: 'week', now: new Date() } as never);
    render(<CalendarScreen />);
    const strip = screen.getByTestId('week-now-strip');
    expect(within(strip).getByText(/Programovací jazyk Java/)).toBeTruthy();
    expect(within(strip).getByText(/Q07/)).toBeTruthy();
    // How long it has left, as Den's card says it.
    expect(within(strip).getByTestId('week-now-ends-in').textContent).toMatch(/konec za \d+ min/);
  });

  it('has no Teď strip when nothing is running', () => {
    useAppStore.setState({ mobileCalendarView: 'week' } as never);
    render(<CalendarScreen />);
    expect(screen.getByTestId('week-grid')).toBeTruthy();
    expect(screen.queryByTestId('week-now-strip')).toBeNull();
  });

  // Decision 5: the room is on the block — the code, not the campus in brackets.
  it('a block shows the room without its campus', () => {
    useAppStore.setState({
      mobileCalendarView: 'week',
      schedule: { data: [{ ...java, room: 'Q07 (Brno)' }], status: 'success' },
    } as never);
    render(<CalendarScreen />);
    const block = screen.getByRole('button', { name: /Programovací jazyk Java/ });
    expect(within(block).getByText('Q07')).toBeTruthy();
  });

  // Decision 6: the sheet learns which lesson it came from, only from Týden.
  it('a block opens the subject carrying its lesson', () => {
    useAppStore.setState({ mobileCalendarView: 'week' } as never);
    render(<CalendarScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Programovací jazyk Java/ }));
    expect(useAppStore.getState().mobileSheets.at(-1)).toMatchObject({
      kind: 'subjectDrawer',
      courseCode: 'EBC-PJ',
      weekLesson: { id: 'pj' },
    });
  });

  // Decision 12: the switch back to Den lands on today in this week…
  it('switching to Den in this week lands on today', () => {
    useAppStore.setState({
      mobileCalendarView: 'week',
      mobileSelectedDayIso: '2026-10-06',
    } as never);
    render(<CalendarScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Den' }));
    expect(useAppStore.getState().mobileCalendarView).toBe('day');
    expect(useAppStore.getState().mobileSelectedDayIso).toBe('2026-10-07');
  });

  // …and in another week on its first day with lessons (here none: Monday).
  it('switching to Den in another week lands on that week', () => {
    useAppStore.setState({
      mobileCalendarView: 'week',
      mobileSelectedDayIso: '2026-10-14',
    } as never);
    render(<CalendarScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Den' }));
    expect(useAppStore.getState().mobileSelectedDayIso).toBe('2026-10-12');
  });

  it('in a week with lessons, the first lesson day', () => {
    useAppStore.setState({
      mobileCalendarView: 'week',
      mobileSelectedDayIso: '2026-10-14',
      schedule: { data: [{ ...java, id: 'pj2', date: '20261015' }], status: 'success' },
    } as never);
    render(<CalendarScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Den' }));
    expect(useAppStore.getState().mobileSelectedDayIso).toBe('2026-10-15');
  });

  /**
   * Decision 3: a pinch is a shortcut on top of the switch. Pinching in on Den
   * zooms out to Týden; spreading on a day in Týden opens that day in Den.
   * Either way the view is remembered, like every other switch.
   */
  const fingers = (el: HTMLElement, a: [number, number], b: [number, number]) => [
    { identifier: 1, clientX: a[0], clientY: a[1], target: el },
    { identifier: 2, clientX: b[0], clientY: b[1], target: el },
  ];
  const twoFingers = (el: HTMLElement, from: number, to: number) => {
    fireEvent.touchStart(el, { touches: fingers(el, [200 - from, 300], [200 + from, 300]) });
    for (const f of [0.33, 0.66, 1]) {
      const half = from + (to - from) * f;
      fireEvent.touchMove(el, { touches: fingers(el, [200 - half, 300], [200 + half, 300]) });
    }
    fireEvent.touchEnd(el, { touches: [] });
  };

  it('pinching in on Den zooms out to Týden', () => {
    render(<CalendarScreen />);
    twoFingers(screen.getByTestId('calendar-screen'), 120, 40);
    expect(useAppStore.getState().mobileCalendarView).toBe('week');
  });

  it('spreading on a day in Týden opens that day in Den', () => {
    useAppStore.setState({ mobileCalendarView: 'week' } as never);
    render(<CalendarScreen />);
    const tuesday = screen.getByTestId('week-grid').querySelector('[data-day-iso="2026-10-06"]');
    expect(tuesday).toBeTruthy();
    const original = document.elementFromPoint;
    document.elementFromPoint = () => tuesday;
    try {
      twoFingers(screen.getByTestId('calendar-screen'), 40, 120);
    } finally {
      document.elementFromPoint = original;
    }
    expect(useAppStore.getState().mobileCalendarView).toBe('day');
    expect(useAppStore.getState().mobileSelectedDayIso).toBe('2026-10-06');
  });

  it('a small two-finger wobble changes nothing', () => {
    render(<CalendarScreen />);
    twoFingers(screen.getByTestId('calendar-screen'), 100, 90);
    expect(useAppStore.getState().mobileCalendarView).toBe('day');
  });

  // "It just shows a red column" — Dominik, 2026-10-30, on 28 October. The
  // day row says why, under the day's name; the column stays empty.
  it('a holiday says so under its day, not in the grid', () => {
    useAppStore.setState({
      mobileCalendarView: 'week',
      mobileSelectedDayIso: '2026-10-28',
    } as never);
    render(<CalendarScreen />);
    const strip = screen.getByTestId('day-strip');
    const chip = within(strip).getByRole('button', { name: /St 28/ });
    expect(within(chip).getByText('svátek')).toBeTruthy();
    expect(within(strip).getAllByText('svátek')).toHaveLength(1);
    expect(within(screen.getByTestId('week-grid')).queryByText(/svátek/i)).toBeNull();
  });

  // Halloween week: decorations only in free space, never on a block.
  it('decorates the week during Halloween, in free space only', () => {
    vi.setSystemTime(new Date('2026-11-04T10:00:00'));
    useAppStore.setState({
      mobileCalendarView: 'week',
      now: new Date(),
      mobileSelectedDayIso: '2026-11-04',
      schedule: { data: [{ ...java, date: '20261103' }], status: 'success' },
    } as never);
    render(<CalendarScreen />);
    const grid = screen.getByTestId('week-grid');
    expect(within(grid).getByTestId('week-halloween-web')).toBeTruthy();
    expect(within(grid).getByTestId('week-halloween-spider')).toBeTruthy();
    expect(within(grid).getAllByTestId('week-halloween-pumpkin').length).toBeGreaterThan(0);
    // Java is Tuesday 15:00–16:50, so Tuesday has no free end: no pumpkin
    // may sit in its column. Where the spider and pumpkins go is pinned in
    // weekHalloween.test.ts; this checks the grid draws them in those columns.
    const columnOf = (el: Element) => el.closest('[data-day-iso]')?.getAttribute('data-day-iso');
    const pumpkinDays = within(grid).getAllByTestId('week-halloween-pumpkin').map(columnOf);
    expect(pumpkinDays).not.toContain('2026-11-03');
    expect(columnOf(within(grid).getByTestId('week-halloween-spider'))).toBe('2026-11-04');
  });

  it('draws no Halloween outside the week', () => {
    useAppStore.setState({ mobileCalendarView: 'week' } as never);
    render(<CalendarScreen />);
    expect(screen.queryByTestId('week-halloween-web')).toBeNull();
    expect(screen.queryByTestId('week-halloween-spider')).toBeNull();
    expect(screen.queryByTestId('week-halloween-pumpkin')).toBeNull();
  });

  // PR #618 review: a third finger must not leave a stale baseline behind.
  it('a third finger resets the pinch; the remaining pair starts fresh', () => {
    render(<CalendarScreen />);
    const el = screen.getByTestId('calendar-screen');
    const t = (id: number, x: number) => ({ identifier: id, clientX: x, clientY: 300, target: el });
    fireEvent.touchStart(el, { touches: [t(1, 100), t(2, 300)] });
    fireEvent.touchStart(el, { touches: [t(1, 100), t(2, 300), t(3, 380)] });
    fireEvent.touchEnd(el, { touches: [t(2, 300), t(3, 380)] });
    // The remaining pair is 80px apart; against the old 200px baseline that
    // would read as a pinch in. It must not switch.
    fireEvent.touchMove(el, { touches: [t(2, 300), t(3, 380)] });
    expect(useAppStore.getState().mobileCalendarView).toBe('day');
  });

  // PR #618 review: spreading over a day's NAME opens that day too.
  it('a day chip in Týden names its day for a spread', () => {
    useAppStore.setState({ mobileCalendarView: 'week' } as never);
    render(<CalendarScreen />);
    const chip = within(screen.getByTestId('day-strip')).getByRole('button', { name: /Út 6/ });
    expect(chip.closest('[data-day-iso]')?.getAttribute('data-day-iso')).toBe('2026-10-06');
  });

  // CodeRabbit, second round: the same lesson on two days must not announce
  // the same — the block's name carries its day.
  it('the same lesson on two days announces two different days', () => {
    useAppStore.setState({
      mobileCalendarView: 'week',
      schedule: {
        data: [java, { ...java, id: 'pj-mon', date: '20261005' }],
        status: 'success',
      },
    } as never);
    render(<CalendarScreen />);
    const labels = screen
      .getAllByRole('button', { name: /Programovací jazyk Java/ })
      .map((b) => b.getAttribute('aria-label'));
    expect(labels).toHaveLength(2);
    expect(labels.some((l) => /Po 5\. 10\./.test(l ?? ''))).toBe(true);
    expect(labels.some((l) => /St 7\. 10\./.test(l ?? ''))).toBe(true);
    expect(new Set(labels).size).toBe(2);
  });

  // Release review (cubic): a finger resting outside the calendar (the tab
  // bar) plus one on the calendar is not a pinch.
  it('a finger outside the calendar does not make a pinch', () => {
    const { container } = render(
      <>
        <CalendarScreen />
        <div data-testid="outside" />
      </>
    );
    const el = screen.getByTestId('calendar-screen');
    const outside = screen.getByTestId('outside');
    const t = (id: number, x: number, target: Element) => ({
      identifier: id,
      clientX: x,
      clientY: 300,
      target,
    });
    fireEvent.touchStart(el, { touches: [t(1, 100, outside), t(2, 300, el)] });
    fireEvent.touchMove(el, { touches: [t(1, 100, outside), t(2, 150, el)] });
    fireEvent.touchEnd(el, { touches: [] });
    expect(useAppStore.getState().mobileCalendarView).toBe('day');
    expect(container).toBeTruthy();
  });

  // #622 review: a finger that started on the calendar stays in the pinch even
  // if the element under it is removed mid-gesture (its target is detached).
  it('a pinch keeps its fingers when the element under one is removed', () => {
    render(<CalendarScreen />);
    const el = screen.getByTestId('calendar-screen');
    const gone = document.createElement('div');
    const t = (id: number, x: number, target: Element) => ({
      identifier: id,
      clientX: x,
      clientY: 300,
      target,
    });
    fireEvent.touchStart(el, { touches: [t(1, 80, el), t(2, 320, el)] });
    fireEvent.touchMove(el, { touches: [t(1, 160, gone), t(2, 240, el)] });
    expect(useAppStore.getState().mobileCalendarView).toBe('week');
  });

  // #622 review: which fingers began on the calendar is remembered by
  // identifier, across a lift — a finger whose element was removed can still
  // pair with a new calendar finger.
  it('a finger whose element was removed can pair with a new calendar finger', () => {
    render(<CalendarScreen />);
    const el = screen.getByTestId('calendar-screen');
    const gone = document.createElement('div');
    const t = (id: number, x: number, target: Element) => ({
      identifier: id,
      clientX: x,
      clientY: 300,
      target,
    });
    fireEvent.touchStart(el, {
      touches: [t(1, 80, el), t(2, 320, el)],
      changedTouches: [t(1, 80, el), t(2, 320, el)],
    });
    fireEvent.touchEnd(el, { touches: [t(1, 80, gone)], changedTouches: [t(2, 320, el)] });
    fireEvent.touchStart(el, {
      touches: [t(1, 80, gone), t(3, 320, el)],
      changedTouches: [t(3, 320, el)],
    });
    fireEvent.touchMove(el, { touches: [t(1, 160, gone), t(3, 240, el)] });
    expect(useAppStore.getState().mobileCalendarView).toBe('week');
  });
});
