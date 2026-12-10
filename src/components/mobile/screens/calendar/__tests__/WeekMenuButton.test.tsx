import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WeekMenuButton } from '../WeekMenuButton';
import { useAppStore } from '../../../../../store/useAppStore';
import { useIskamStore } from '../../../../../mobile/iskam/iskamStore';
import type { OutletMenu } from '../../../../../types/menuTypes';

// Mon 12 – Fri 16 October 2026. Monday and Wednesday serve; Tuesday does not.
const MENU: OutletMenu[] = [
  {
    outlet: 'X',
    days: [
      { date: 'Pondělí 12. 10. 2026', soup: 'Hrachová', mainDishes: ['Guláš'] },
      { date: 'Úterý 13. 10. 2026', soup: null, mainDishes: [] },
      { date: 'Středa 14. 10. 2026', soup: null, mainDishes: ['Rizoto'] },
    ],
  },
];
const WEEK = ['2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15', '2026-10-16'];

const hat = () => screen.queryByRole('button', { name: 'Jídelníček' });
const opened = () => useAppStore.getState().mobileSheets;

describe('WeekMenuButton', () => {
  beforeEach(() => {
    useAppStore.setState({
      language: 'cz',
      menu: MENU,
      mobileCalendarView: 'week',
      mobileSheets: [],
    } as never);
  });

  // The ISIC balance sits at the top of the same sheet. Den's MenuCard starts
  // its check on the tap; the hat must too, or Týden's sheet has no ISIC row —
  // Dominik on the Pixel, 2026-10-30.
  it('starts the ISIC balance check when tapped, as the menu card does', () => {
    const check = vi.fn(async () => {});
    useIskamStore.setState({ check });
    render(<WeekMenuButton days={WEEK} todayIso="2026-10-07" />);
    fireEvent.click(hat()!);
    expect(check).toHaveBeenCalledTimes(1);
  });

  // The hat opens the menu of the week on screen — no day has to be picked
  // first, which is what made the first version confusing.
  it('opens the shown week’s menu on its first serving day', () => {
    render(<WeekMenuButton days={WEEK} todayIso="2026-10-07" />);
    fireEvent.click(hat()!);
    expect(opened()).toEqual([{ kind: 'menu', dayIso: '2026-10-12', week: WEEK }]);
  });

  it('opens on today in the current week', () => {
    render(<WeekMenuButton days={WEEK} todayIso="2026-10-14" />);
    fireEvent.click(hat()!);
    expect(opened()).toEqual([{ kind: 'menu', dayIso: '2026-10-14', week: WEEK }]);
  });

  // Tuesday serves nothing, so the menu opens on Wednesday, not on a blank day.
  it('skips today when it does not serve, to the next day that does', () => {
    render(<WeekMenuButton days={WEEK} todayIso="2026-10-13" />);
    fireEvent.click(hat()!);
    expect(opened()).toEqual([{ kind: 'menu', dayIso: '2026-10-14', week: WEEK }]);
  });

  // Lunch that has already happened is no answer: late in this week with
  // nothing left to serve, the hat waits for the next week.
  it('is not shown when the rest of this week serves nothing', () => {
    render(<WeekMenuButton days={WEEK} todayIso="2026-10-15" />);
    expect(hat()).toBeNull();
  });

  // Den has it too, so the header is the same in both views (Dominik,
  // 10. 12.), and it opens on the day the student is looking at.
  it('is shown in the day view too, on the selected day when it serves', () => {
    useAppStore.setState({
      mobileCalendarView: 'day',
      mobileSelectedDayIso: '2026-10-14',
    } as never);
    render(<WeekMenuButton days={WEEK} todayIso="2026-10-12" />);
    fireEvent.click(hat()!);
    expect(opened()).toEqual([{ kind: 'menu', dayIso: '2026-10-14', week: WEEK }]);
  });

  // CodeRabbit on #878: late in the week with nothing left to serve, a past
  // day the student is looking at still has its menu.
  it('in the day view, a past selected day that served still shows its menu', () => {
    useAppStore.setState({
      mobileCalendarView: 'day',
      mobileSelectedDayIso: '2026-10-12',
    } as never);
    render(<WeekMenuButton days={WEEK} todayIso="2026-10-15" />);
    fireEvent.click(hat()!);
    expect(opened()).toEqual([{ kind: 'menu', dayIso: '2026-10-12', week: WEEK }]);
  });

  it('in the day view, a selected day that does not serve opens the next that does', () => {
    useAppStore.setState({
      mobileCalendarView: 'day',
      mobileSelectedDayIso: '2026-10-13',
    } as never);
    render(<WeekMenuButton days={WEEK} todayIso="2026-10-12" />);
    fireEvent.click(hat()!);
    expect(opened()).toEqual([{ kind: 'menu', dayIso: '2026-10-12', week: WEEK }]);
  });

  // Like the extension's hat: no menu, no control.
  it('is not shown for a week nothing serves', () => {
    render(<WeekMenuButton days={['2026-10-19', '2026-10-20']} todayIso="2026-10-07" />);
    expect(hat()).toBeNull();
    useAppStore.setState({ menu: null } as never);
    render(<WeekMenuButton days={WEEK} todayIso="2026-10-07" />);
    expect(hat()).toBeNull();
  });
});
