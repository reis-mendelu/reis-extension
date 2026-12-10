import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { createRef } from 'react';
import { useAppStore } from '../../../../../store/useAppStore';
import { IndexedDBService } from '../../../../../services/storage';
import { WeekBody } from '../WeekBody';
import type { MapEvent } from '../../../../../types/events';

vi.mock('../../../../../api/featureUsage', () => ({ trackFeatureSignal: vi.fn() }));

/**
 * Týden's society events (RE-006, m6) and RE-009: the whole day — its name,
 * its date and its tag — is one control. A day with one event opens
 * that event's card, a day with more opens the day's list, both in the sheet
 * over the week. A day with none does nothing: no Den, no press. A one-time
 * bubble says so the first time a week has an event day.
 */
const ev = (over: Partial<MapEvent>): MapEvent =>
  ({
    id: 'x',
    title: 'Akce',
    description: null,
    url: '',
    date: '2026-12-08',
    endDate: null,
    time: null,
    location: null,
    imageUrl: null,
    organizerKey: 'mendelu',
    societyId: 'nobody',
    coord: null,
    roomCode: null,
    venueKind: 'offcampus',
    category: 'party',
    emoji: null,
    subscribersOnly: false,
    createdAt: null,
    kind: 'event',
    ...over,
  }) as MapEvent;

const pdv = ev({ id: 'pdv', title: 'Pro Dobro Vánoc', time: '10:00', emoji: '1f381' });
const ice = ev({ id: 'ice', title: 'Karneval na ledě', time: '18:00', emoji: '26f8' });
const quiz = ev({ id: 'quiz', title: 'Kvíz', time: '19:00', emoji: '2753' });
const thu = ev({ id: 'thu', title: 'Čtvrteční kino', date: '2026-12-10', emoji: '1f3ac' });

const setEvents = (mapEvents: MapEvent[], hintSeen: boolean | null = true) =>
  useAppStore.setState({
    language: 'cz',
    mapEvents,
    mobileSheets: [],
    mobileCalendarView: 'week',
    // The lesson bubble is done with here: these tests are about the event one.
    hintSeen:
      hintSeen === null
        ? { calendar_event_click: true }
        : { event_tap: hintSeen, calendar_event_click: true },
    now: new Date('2026-12-07T09:00:00'),
  } as never);

const renderWeek = (selectedIso = '2026-12-08') =>
  render(
    <WeekBody
      lessons={[]}
      selectedIso={selectedIso}
      lessonDates={new Set()}
      nowNext={null}
      onRoute={() => {}}
      onSelectDay={() => {}}
      pullSurfaceRef={createRef()}
    />
  );

const chip = (iso: string) =>
  within(screen.getByTestId('day-strip'))
    .getAllByRole('button')
    .find((b) => b.dataset.dayIso === iso)!;

describe('Týden: a day with events is one control', () => {
  beforeEach(() => setEvents([pdv, ice, quiz, thu]));

  it('the tag sits inside the day chip: the count on a day with more', () => {
    renderWeek();
    const tue = chip('2026-12-08');
    const tag = within(tue).getByTestId('day-event-chip');
    expect(tag.querySelectorAll('img')).toHaveLength(1);
    expect(tag.textContent).toContain('3 akce');
    // The name, the date and the tag are one button.
    expect(tue.textContent).toMatch(/Út\s*8/);
    // Its visible "Út 8" names it, then the count (WCAG 2.5.3).
    expect(tue).toHaveAccessibleName(/^Út\s*8.*Akce tento den: 3$/);
    expect(tue.getAttribute('aria-label')).toBeNull();
  });

  it('a day with one event shows its emoji and title (Google Calendar’s way)', () => {
    renderWeek();
    const tag = within(chip('2026-12-10')).getByTestId('day-event-chip');
    expect(tag.querySelectorAll('img')).toHaveLength(1);
    expect(tag.textContent).toContain('Čtvrteční kino');
  });

  it('looks like Den’s strip and shows the day’s press state', () => {
    renderWeek();
    const tag = within(chip('2026-12-08')).getByTestId('day-event-chip');
    expect(tag.className).toContain('border-primary/40');
    expect(tag.className).toContain('bg-primary/10');
    expect(tag.className).toContain('group-active:');
    expect(chip('2026-12-08').className).toContain('group');
  });

  it('a multi-day event alone on its days is one tag across them', () => {
    setEvents([ev({ id: 'trip', title: 'Výlet', date: '2026-12-09', endDate: '2026-12-11' })]);
    renderWeek();
    const tag = within(chip('2026-12-09')).getByTestId('day-event-chip');
    expect(tag.style.width).toBe('calc(3 * 100% + 2 * var(--wk-gap))');
    expect(within(chip('2026-12-10')).queryByTestId('day-event-chip')).toBeNull();
    expect(within(chip('2026-12-11')).queryByTestId('day-event-chip')).toBeNull();
    // A tap on the run lands on the day under it (CodeRabbit on #878).
    expect(tag.className).toContain('pointer-events-none');
    fireEvent.click(chip('2026-12-10'));
    expect(useAppStore.getState().mobileSheets.at(-1)).toEqual({
      kind: 'dayEvents',
      dayIso: '2026-12-10',
      eventId: 'trip',
    });
    // A day under the run is still its own hint anchor (Den's bubble).
    expect(
      chip('2026-12-11').querySelector('[data-event-hint-anchor="2026-12-11"]')
    ).not.toBeNull();
    // A day under the run keeps its count for a screen reader.
    expect(chip('2026-12-11')).toHaveAccessibleName(/^Pá\s*11.*Akce tento den: 1$/);
  });

  it('a week without events has no row of tags at all', () => {
    renderWeek('2026-12-15');
    expect(screen.queryByTestId('day-event-chip')).toBeNull();
    expect(screen.queryAllByTestId('week-event-holiday')).toHaveLength(0);
  });

  it('a day with several events opens the day’s list', () => {
    renderWeek();
    fireEvent.click(chip('2026-12-08'));
    expect(useAppStore.getState().mobileSheets.at(-1)).toEqual({
      kind: 'dayEvents',
      dayIso: '2026-12-08',
    });
    expect(useAppStore.getState().mobileCalendarView).toBe('week');
  });

  it('a day with one event opens that event’s card', () => {
    renderWeek();
    fireEvent.click(chip('2026-12-10'));
    expect(useAppStore.getState().mobileSheets.at(-1)).toEqual({
      kind: 'dayEvents',
      dayIso: '2026-12-10',
      eventId: 'thu',
    });
  });

  it('a day without events does nothing: no sheet, no Den, no press', () => {
    renderWeek();
    const mon = chip('2026-12-07');
    fireEvent.click(mon);
    expect(useAppStore.getState().mobileSheets).toEqual([]);
    expect(useAppStore.getState().mobileCalendarView).toBe('week');
    expect(useAppStore.getState().mobileSelectedDayIso).not.toBe('2026-12-07');
    expect(mon).toHaveAttribute('aria-disabled', 'true');
    expect(mon).toHaveAttribute('tabindex', '-1');
    expect(within(mon).queryByTestId('day-event-chip')).toBeNull();
  });

  it('with no events anywhere, no day is a control and none opens Den', () => {
    setEvents([]);
    renderWeek();
    for (const b of within(screen.getByTestId('day-strip')).getAllByRole('button')) {
      expect(b).toHaveAttribute('aria-disabled', 'true');
    }
    fireEvent.click(chip('2026-12-09'));
    expect(useAppStore.getState().mobileCalendarView).toBe('week');
  });

  // Review of #846: a Saturday party for a student never taught at weekends.
  it('a weekend event gets its day', () => {
    setEvents([ev({ id: 'sat', title: 'Sobotní párty', date: '2026-12-12' }), pdv]);
    renderWeek();
    expect(within(chip('2026-12-12')).getByTestId('day-event-chip')).toBeTruthy();
  });

  it('says "svátek" on a holiday without events, in the same slot', () => {
    setEvents([ev({ id: 'xmas', title: 'Vánoční trh', date: '2026-12-21' })]);
    renderWeek('2026-12-21');
    const words = screen.getAllByTestId('week-event-holiday').filter((h) => h.textContent !== '');
    expect(words).toHaveLength(2); // Thursday 24 and Friday 25 December
    expect(words[0]!.className).toContain('max-[359px]:text-[9px]');
  });
});

describe('Týden: the one-time hint', () => {
  it('shows under the week’s first event day while unseen', () => {
    setEvents([thu, pdv], false);
    renderWeek();
    const hint = screen.getByTestId('event-tap-hint');
    expect(hint.textContent).toContain('Klepni a uvidíš akci');
  });

  it('a tap on it closes it for good, and the flag is kept on the device', async () => {
    const set = vi.spyOn(IndexedDBService, 'set').mockResolvedValue(undefined as never);
    setEvents([pdv], false);
    renderWeek();
    fireEvent.click(screen.getByTestId('event-tap-hint'));
    expect(screen.queryByTestId('event-tap-hint')).toBeNull();
    expect(useAppStore.getState().hintSeen.event_tap).toBe(true);
    expect(set).toHaveBeenCalledWith('meta', 'hint_seen_event_tap', true);
    // Not a tap on the day under it.
    expect(useAppStore.getState().mobileSheets).toEqual([]);
    set.mockRestore();
  });

  it('opening a day’s events counts as seen', () => {
    setEvents([pdv], false);
    renderWeek();
    fireEvent.click(chip('2026-12-08'));
    expect(useAppStore.getState().hintSeen.event_tap).toBe(true);
    expect(screen.queryByTestId('event-tap-hint')).toBeNull();
  });

  it('never shows once seen, nor before the flag is read, nor in a week without events', async () => {
    setEvents([pdv], true);
    const { unmount } = renderWeek();
    expect(screen.queryByTestId('event-tap-hint')).toBeNull();
    unmount();

    // Not read yet: nothing, then the stored "seen" keeps it away.
    const get = vi.spyOn(IndexedDBService, 'get').mockResolvedValue(true as never);
    setEvents([pdv], null);
    const second = renderWeek();
    expect(screen.queryByTestId('event-tap-hint')).toBeNull();
    await act(async () => {});
    expect(screen.queryByTestId('event-tap-hint')).toBeNull();
    get.mockRestore();
    second.unmount();

    setEvents([pdv], false);
    renderWeek('2026-12-15');
    expect(screen.queryByTestId('event-tap-hint')).toBeNull();
  });
});
