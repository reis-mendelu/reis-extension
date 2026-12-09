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
 * its date and its emoji pill — is one control. A day with one event opens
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

  it('the pill sits inside the day chip, two emoji then +N', () => {
    renderWeek();
    const tue = chip('2026-12-08');
    const pill = within(tue).getByTestId('day-events-pill');
    expect(within(pill).getByTestId('day-events-two').querySelectorAll('img')).toHaveLength(2);
    expect(within(pill).getByTestId('day-events-more-2').textContent).toBe('+1');
    // The name, the date and the pill are one button.
    expect(tue.textContent).toMatch(/Út\s*8/);
    // Its visible "Út 8" names it, then the count (WCAG 2.5.3), never "+2".
    expect(tue).toHaveAccessibleName(/^Út\s*8.*Akce tento den: 3$/);
    expect(tue.getAttribute('aria-label')).toBeNull();
  });

  it('a chip-style pill with a press state, never primary', () => {
    renderWeek();
    const pill = within(chip('2026-12-08')).getByTestId('day-events-pill');
    expect(pill.className).toContain('rounded-full');
    expect(pill.className).toContain('bg-base-content/15');
    // Dominik 9. 12.: an outline around two pictures looked squeezed.
    expect(pill.className).not.toMatch(/ring-/);
    expect(pill.className).toContain('group-active:');
    expect(pill.className).not.toMatch(/primary/);
    expect(chip('2026-12-08').className).toContain('group');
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
    expect(within(mon).queryByTestId('day-events-pill')).toBeNull();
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
    expect(within(chip('2026-12-12')).getByTestId('day-events-pill')).toBeTruthy();
  });

  // Elijah 8. 12.: by the column's width, not the day count. Two pictures
  // from 56px, where they fit with real padding (Dominik 9. 12., variant B).
  it('renders both layouts and the cell width picks one', () => {
    renderWeek();
    const pill = within(chip('2026-12-08')).getByTestId('day-events-pill');
    expect(pill.parentElement!.className).toContain('@container');
    expect(within(pill).getByTestId('day-events-two').className).toContain('@[56px]:flex');
    const one = within(pill).getByTestId('day-events-one');
    expect(one.className).toContain('@[56px]:hidden');
    expect(one.querySelectorAll('img')).toHaveLength(1);
    expect(one.textContent).toBe('+2');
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
