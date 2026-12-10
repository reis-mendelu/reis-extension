import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BottomNav } from '../BottomNav';
import { useAppStore } from '../../../../store/useAppStore';

/**
 * The phone's Akce panel has its own way out, and the floating pill over it
 * hid "Do kalendáře" and "Více informací" at the foot of an event (Elijah, 6
 * December 2026). The card over the map is not the panel: the nav stays for
 * it. The iPad has no panel — its rail sits beside the map — so its nav stays.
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
    mapEventExpanded: false,
  } as never);
});
afterEach(() => vi.restoreAllMocks());

describe('BottomNav over the phone Akce panel', () => {
  it('shows over the bare map', () => {
    render(<BottomNav />);
    expect(nav()).toBeInTheDocument();
  });

  it('steps aside for the overview', () => {
    useAppStore.setState({ mapEventsOpen: true } as never);
    render(<BottomNav />);
    expect(nav()).not.toBeInTheDocument();
  });

  it('stays for an event card over the map', () => {
    useAppStore.setState({ mapSelection: EVENT } as never);
    render(<BottomNav />);
    expect(nav()).toBeInTheDocument();
  });

  it('steps aside for an event card tapped open into the panel', () => {
    useAppStore.setState({ mapSelection: EVENT, mapEventExpanded: true } as never);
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
