import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BottomNav } from '../BottomNav';
import { useAppStore } from '../../../../store/useAppStore';

/**
 * The phone's events page is a full screen with its own way out, and the
 * floating pill over it hid "Do kalendáře" and "Více informací" at the foot of
 * an event (Elijah, 6 December 2026). The iPad has no such page — its rail
 * sits beside the map — so its nav stays.
 */
const EVENT = { kind: 'event', event: { id: 'e1', title: 'Kvíz' } };
const nav = () => screen.queryByRole('navigation');
const wide = (matches: boolean) =>
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList
  );

beforeEach(() => {
  wide(false);
  useAppStore.setState({
    mobileTab: 'map',
    language: 'cz',
    keyboardOpen: false,
    mapEventsOpen: false,
    mapSelection: null,
  } as never);
});
afterEach(() => vi.restoreAllMocks());

describe('BottomNav over the phone events page', () => {
  it('shows over the bare map', () => {
    render(<BottomNav />);
    expect(nav()).toBeInTheDocument();
  });

  it('steps aside for the overview', () => {
    useAppStore.setState({ mapEventsOpen: true } as never);
    render(<BottomNav />);
    expect(nav()).not.toBeInTheDocument();
  });

  it('steps aside for an event', () => {
    useAppStore.setState({ mapSelection: EVENT } as never);
    render(<BottomNav />);
    expect(nav()).not.toBeInTheDocument();
  });

  it('stays on an iPad, where the list is a rail beside the map', () => {
    wide(true);
    useAppStore.setState({ mapEventsOpen: true, mapSelection: EVENT } as never);
    render(<BottomNav />);
    expect(nav()).toBeInTheDocument();
  });

  it('stays on another tab', () => {
    useAppStore.setState({ mobileTab: 'calendar', mapEventsOpen: true } as never);
    render(<BottomNav />);
    expect(nav()).toBeInTheDocument();
  });
});
