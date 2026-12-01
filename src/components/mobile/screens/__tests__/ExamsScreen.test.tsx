import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { ExamsScreen } from '../ExamsScreen';
import { ExamTimeline } from '../exams/ExamTimeline';
import { useAppStore } from '../../../../store/useAppStore';
import type { ExamSubject } from '../../../../types/exams';
import type { TimelinePoint } from '../../../../utils/mobile/examTimeline';

function point(overrides: Partial<TimelinePoint> = {}): TimelinePoint {
  return {
    id: overrides.id ?? 'p1',
    subjectCode: overrides.subjectCode ?? 'EBC-ALG',
    date: overrides.date ?? new Date('2026-06-01T09:00:00'),
    daysLeft: overrides.daysLeft ?? 5,
    label: overrides.label ?? '1.6.2026 09:00',
    shortLabel: overrides.shortLabel ?? '1.6.',
  };
}

function subject(
  sections: ExamSubject['sections'],
  overrides: Partial<ExamSubject> = {}
): ExamSubject {
  return {
    version: 1,
    id: overrides.id ?? 'sub-1',
    name: overrides.name ?? 'Algoritmizace',
    code: overrides.code ?? 'EBC-ALG',
    sections,
  };
}

function setExams(data: ExamSubject[]) {
  useAppStore.setState({ exams: { data, status: 'success', error: null } });
}

describe('ExamsScreen', () => {
  beforeEach(() => {
    useAppStore.setState({
      language: 'cz',
      // Pinned before the 1.6.2026 terms below. Unset, the store clock is the
      // real date, and once that passes June these registered exams count as
      // already sat — which the screen now hides (see dropFinished).
      now: new Date(2026, 4, 25, 9, 0),
      syncStatus: {
        isSyncing: false,
        lastSync: 1,
        error: null,
        handshakeDone: true,
        handshakeTimedOut: false,
      },
      exams: { data: [], status: 'success', error: null },
      examClassmates: {},
      examClassmatesLoading: {},
      examClassmatesError: {},
      lastExamClassmatesFetchedAt: {},
    });
  });

  it('renders the empty state when there are no exams', () => {
    render(<ExamsScreen />);
    expect(screen.getByText('Žádné zkoušky')).toBeInTheDocument();
  });

  it('offers to report from the empty state', () => {
    useAppStore.setState({ reportOpen: false, reportPrefill: null } as never);
    render(<ExamsScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Chybí tu něco? Nahlásit' }));
    expect(useAppStore.getState().reportPrefill).toEqual({
      title: 'Zkoušky: prázdný seznam',
      page: 'exams',
    });
  });

  it('renders a collapsed card for a subject with terms', () => {
    setExams([
      subject([
        {
          id: 'sec-1',
          name: 'zkouška',
          type: 'exam',
          status: 'available',
          terms: [{ id: 'term-1', date: '1.6.2026', time: '09:00', canRegisterNow: true }],
        },
      ]),
    ]);
    render(<ExamsScreen />);
    expect(screen.getByText('Algoritmizace')).toBeInTheDocument();
    expect(screen.queryByText('Přihlásit')).not.toBeInTheDocument();
  });

  it('shows Přihlásit on a registerable term once the card is expanded', () => {
    setExams([
      subject([
        {
          id: 'sec-1',
          name: 'zkouška',
          type: 'exam',
          status: 'available',
          terms: [{ id: 'term-1', date: '1.6.2026', time: '09:00', canRegisterNow: true }],
        },
      ]),
    ]);
    render(<ExamsScreen />);
    fireEvent.click(screen.getByText('Algoritmizace'));
    expect(screen.getByText('Přihlásit')).toBeInTheDocument();
  });

  it('shows obsazeno and no register button for a full term', () => {
    setExams([
      subject([
        {
          id: 'sec-1',
          name: 'zkouška',
          type: 'exam',
          status: 'available',
          terms: [
            { id: 'term-1', date: '1.6.2026', time: '09:00', canRegisterNow: true, full: true },
          ],
        },
      ]),
    ]);
    render(<ExamsScreen />);
    fireEvent.click(screen.getByText('Algoritmizace'));
    expect(screen.getByText('obsazeno')).toBeInTheDocument();
    expect(screen.queryByText('Přihlásit')).not.toBeInTheDocument();
  });

  it('renders the watch button for a term carrying a watchdogUrl', () => {
    setExams([
      subject([
        {
          id: 'sec-1',
          name: 'zkouška',
          type: 'exam',
          status: 'available',
          terms: [
            {
              id: 'term-1',
              date: '1.6.2026',
              time: '09:00',
              canRegisterNow: false,
              watchdogUrl: 'https://is.mendelu.cz/x?aktivace=1',
            },
          ],
        },
      ]),
    ]);
    render(<ExamsScreen />);
    fireEvent.click(screen.getByText('Algoritmizace'));
    expect(screen.getByTestId('watch-toggle')).toBeInTheDocument();
  });

  // Unregistering is destructive, so it lives behind the card's chevron
  // rather than sitting on every collapsed registered card.
  it('reveals Odhlásit for a registered section only once expanded', () => {
    useAppStore.setState({
      examClassmates: { 'term-1': [] },
      lastExamClassmatesFetchedAt: { 'term-1': Date.now() },
    });
    setExams([
      subject([
        {
          id: 'sec-1',
          name: 'zkouška',
          type: 'exam',
          status: 'registered',
          registeredTerm: { id: 'term-1', date: '1.6.2026', time: '09:00' },
          terms: [{ id: 'term-1', date: '1.6.2026', time: '09:00' }],
        },
      ]),
    ]);
    render(<ExamsScreen />);
    expect(screen.queryByText('Odhlásit')).not.toBeInTheDocument();

    // From its tile in the strip: registered exams have no list card of their own.
    fireEvent.click(screen.getByRole('button', { pressed: false }));
    expect(screen.getByText('Odhlásit')).toBeInTheDocument();
  });

  // Registered exams split by week; anything not registered lands in the
  // open-slots group. The fixture's 1.6.2026 is well in the past, so it sorts
  // into "later" rather than "this week".
  it('groups a registered section by week and a non-registered one under open slots', () => {
    useAppStore.setState({
      examClassmates: { 'term-1': [] },
      lastExamClassmatesFetchedAt: { 'term-1': Date.now() },
    });
    setExams([
      subject(
        [
          {
            id: 'sec-reg',
            name: 'zkouška',
            type: 'exam',
            status: 'registered',
            registeredTerm: { id: 'term-1', date: '1.6.2026', time: '09:00' },
            terms: [{ id: 'term-1', date: '1.6.2026', time: '09:00' }],
          },
        ],
        { id: 'sub-reg', name: 'RegisteredSubject', code: 'REG-1' }
      ),
      subject(
        [
          {
            id: 'sec-avail',
            name: 'zkouška',
            type: 'exam',
            status: 'available',
            terms: [{ id: 'term-2', date: '2.6.2026', time: '10:00', canRegisterNow: true }],
          },
        ],
        { id: 'sub-avail', name: 'AvailableSubject', code: 'AVL-1' }
      ),
    ]);
    render(<ExamsScreen />);
    // Scoped to the list: the "what's coming" strip repeats every registered
    // exam above it, so an unscoped indexOf finds the subject there first.
    const listText = screen.getByTestId('exam-list').textContent ?? '';
    const registeredIdx = listText.indexOf('Přihlášené');
    const openIdx = listText.indexOf('Otevřené termíny');
    expect(registeredIdx).toBeGreaterThanOrEqual(0);
    expect(openIdx).toBeGreaterThan(registeredIdx);
    expect(listText.indexOf('RegisteredSubject')).toBeLessThan(openIdx);
    expect(listText.indexOf('AvailableSubject')).toBeGreaterThan(openIdx);
  });

  it('shows the registered term once, as the card itself, not as a row under it', () => {
    useAppStore.setState({
      examClassmates: { 'term-1': [] },
      lastExamClassmatesFetchedAt: { 'term-1': Date.now() },
    });
    setExams([
      subject([
        {
          id: 'sec-1',
          name: 'zkouška',
          type: 'exam',
          status: 'registered',
          registeredTerm: { id: 'term-1', date: '1.6.2026', time: '09:00' },
          terms: [{ id: 'term-1', date: '1.6.2026', time: '09:00' }],
        },
      ]),
    ]);
    render(<ExamsScreen />);
    // The strip carries the same subject name, so target the list card.
    fireEvent.click(within(screen.getByTestId('exam-list')).getByText('Algoritmizace'));
    // The card's header IS that term; a row for it below would be the same
    // term twice, one above the other.
    expect(screen.getByText('Odhlásit')).toBeInTheDocument();
    expect(screen.queryByText('tvůj termín')).not.toBeInTheDocument();
  });
});

// Positioning and clustering are `layoutExamTimeline`'s job and are covered in
// utils/mobile/__tests__/examTimelineLayout.test.ts against real widths. These
// cover what only rendering can: jsdom reports a zero-width rail (no layout
// engine), so the component must still paint via the even-spacing fallback.
describe('ExamTimeline', () => {
  const NOW = new Date('2026-05-25T09:00:00');

  it('renders nothing for zero points', () => {
    const { container } = render(<ExamTimeline points={[]} now={NOW} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('centres a single point at 50% of the inset span', () => {
    render(<ExamTimeline points={[point({ id: 'only' })]} now={NOW} />);
    // Renders the short label; the full date+time would not fit alongside
    // its neighbours once there is more than one point.
    const wrapper = screen.getByText('1.6.').parentElement;
    expect(wrapper).toHaveStyle({ left: '50%' });
  });

  it('still lays points out when the rail width is unmeasurable', () => {
    render(
      <ExamTimeline
        points={[
          point({ id: 'first', shortLabel: 'first-label' }),
          point({ id: 'second', shortLabel: 'second-label' }),
        ]}
        now={NOW}
      />
    );
    expect(screen.getByText('first-label').parentElement).toHaveStyle({ left: '0%' });
    expect(screen.getByText('second-label').parentElement).toHaveStyle({ left: '100%' });
  });

  it('centres the points between the two ends', () => {
    render(
      <ExamTimeline
        points={[
          point({ id: 'a', shortLabel: 'a-label' }),
          point({ id: 'b', shortLabel: 'b-label' }),
          point({ id: 'c', shortLabel: 'c-label' }),
        ]}
        now={NOW}
      />
    );
    expect(screen.getByText('b-label').parentElement).toHaveStyle({ left: '50%' });
  });
});

describe('ExamsScreen first-sync loading', () => {
  // Same defect as CalendarScreen's: handshakeDone lands when the crawl STARTS,
  // so "Žádné zkoušky" used to stand in for "still fetching your exams".
  beforeEach(() => {
    useAppStore.setState({
      language: 'cz',
      exams: { data: [], status: 'loading' } as never,
      firstSyncSettled: false,
      syncStatus: {
        isSyncing: true,
        lastSync: null,
        error: null,
        handshakeDone: true,
        handshakeTimedOut: false,
      },
    });
  });

  it('keeps the skeleton up while the first sync is still fetching', () => {
    render(<ExamsScreen />);
    expect(screen.getByTestId('exams-skeleton')).toBeInTheDocument();
    expect(screen.getByText('Načítám zkoušky…')).toBeInTheDocument();
  });

  it('says the load failed rather than showing an empty exam list', () => {
    useAppStore.setState({
      firstSyncSettled: true,
      syncLoaded: {},
      syncStatus: {
        isSyncing: false,
        lastSync: 1,
        error: 'boom',
        handshakeDone: true,
        handshakeTimedOut: false,
      },
    });
    render(<ExamsScreen />);
    expect(screen.getByTestId('exams-error')).toBeInTheDocument();
  });

  it('shows the real empty state when the exam fetch succeeded with none', () => {
    useAppStore.setState({ firstSyncSettled: true, syncLoaded: { exams: true } });
    render(<ExamsScreen />);
    expect(screen.queryByTestId('exams-error')).not.toBeInTheDocument();
  });

  it('drops the skeleton as soon as the exam fetch reports back, empty or not', () => {
    // The 20-second wait: outside exam season the answer is "none", and
    // emptiness alone cannot say whether it has arrived.
    useAppStore.setState({ syncLoaded: { exams: true } });
    render(<ExamsScreen />);
    expect(screen.queryByTestId('exams-skeleton')).not.toBeInTheDocument();
  });

  it('drops the skeleton once that sync has finished', () => {
    useAppStore.setState({
      firstSyncSettled: true,
      syncStatus: {
        isSyncing: false,
        lastSync: 1,
        error: null,
        handshakeDone: true,
        handshakeTimedOut: false,
      },
    });
    render(<ExamsScreen />);
    expect(screen.queryByTestId('exams-skeleton')).not.toBeInTheDocument();
  });

  it('does not fall back to the skeleton on a later background sync', () => {
    useAppStore.setState({ firstSyncSettled: true });
    render(<ExamsScreen />);
    expect(screen.queryByTestId('exams-skeleton')).not.toBeInTheDocument();
  });
});
