import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { useAppStore } from '../../../../../store/useAppStore';
import { DayChips } from '../DayChips';
import type { MapEvent } from '../../../../../types/events';

/**
 * Den carries the same tags under the days as Týden (Dominik, 10. 12.: "it
 * fits over the day"), so the row says which days have something before one
 * is tapped. In Den a tap on a tag opens its event and moves to its day, a tap
 * elsewhere on a day selects it, a tap on the selected day opens its event,
 * and the lesson dot stays. They replaced Den's strip above the hours.
 */
const svarak = {
  id: 'svarak',
  title: 'Svařák na podporu centra Tereza',
  description: null,
  url: '',
  date: '2026-12-15',
  endDate: null,
  time: '08:30',
  location: null,
  imageUrl: null,
  organizerKey: 'mendelu',
  societyId: 'nobody',
  coord: null,
  roomCode: null,
  venueKind: 'offcampus',
  category: 'party',
  emoji: '1f377',
  subscribersOnly: false,
  createdAt: null,
  kind: 'event',
} as MapEvent;

const day = (n: number) => screen.getByRole('button', { name: new RegExp(`\\b${n}\\b`) });

describe('DayChips in Den: the week’s event tags', () => {
  beforeEach(() => {
    useAppStore.setState({
      language: 'cz',
      mapEvents: [svarak],
      mobileSheets: [],
      now: new Date('2026-12-14T09:00:00'),
    } as never);
  });

  it('puts the tag under its day, keeps the dot, and a tap selects the day', () => {
    const onSelect = vi.fn();
    render(
      <DayChips selectedIso="2026-12-14" onSelect={onSelect} lessonDates={new Set(['20261215'])} />
    );
    const tag = within(day(15)).getByTestId('day-event-chip');
    expect(tag).toHaveTextContent('Svařák');
    expect(within(day(15)).getByTestId('day-chip-lessons')).toBeInTheDocument();
    expect(within(day(16)).queryByTestId('day-event-chip')).toBeNull();
    fireEvent.click(day(15));
    expect(onSelect).toHaveBeenCalledWith('2026-12-15');
    expect(useAppStore.getState().mobileSheets).toEqual([]);
  });

  it('a tap on the selected day opens its event', () => {
    const onSelect = vi.fn();
    render(<DayChips selectedIso="2026-12-15" onSelect={onSelect} lessonDates={new Set()} />);
    fireEvent.click(day(15));
    expect(onSelect).not.toHaveBeenCalled();
    expect(useAppStore.getState().mobileSheets).toEqual([
      { kind: 'dayEvents', dayIso: '2026-12-15', eventId: 'svarak' },
    ]);
  });

  it('a tap on the tag of another day opens its event and moves to that day', () => {
    // Dominik, 10. 12.: tapping Svařák from Monday first only switched the day.
    const onSelect = vi.fn();
    render(<DayChips selectedIso="2026-12-14" onSelect={onSelect} lessonDates={new Set()} />);
    fireEvent.click(within(day(15)).getByTestId('day-event-chip'));
    expect(onSelect).toHaveBeenCalledWith('2026-12-15');
    expect(useAppStore.getState().mobileSheets).toEqual([
      { kind: 'dayEvents', dayIso: '2026-12-15', eventId: 'svarak' },
    ]);
  });

  it('a week without events has no tags at all', () => {
    useAppStore.setState({ mapEvents: [] } as never);
    render(<DayChips selectedIso="2026-12-14" onSelect={() => {}} lessonDates={new Set()} />);
    expect(screen.queryByTestId('day-event-chip')).toBeNull();
  });
});
