import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MenuPopoverContent } from '../MenuPopoverContent';
import { useAppStore } from '../../../store/useAppStore';
import type { OutletMenu } from '../../../types/menuTypes';

const DAY = '2026-11-09'; // a Monday
const outlet = (name: string, hours?: string[]): OutletMenu => ({
  outlet: name,
  hours,
  days: [{ date: '9. 11. 2026', soup: null, mainDishes: [`Jídlo ${name}`] }],
});

/** The extension's half of the canteens' opening hours: the same block as the phone's sheet. */
describe('MenuPopoverContent — a canteen’s opening hours', () => {
  beforeEach(() => {
    useAppStore.setState({
      language: 'cz',
      pizzeria: null,
      menuLoading: false,
      menuError: false,
      userFaculty: 'PEF',
      venuePins: [],
    } as never);
  });

  it('shows the hours of the canteen, under its dishes', () => {
    useAppStore.setState({
      menu: [outlet('X', ['Po-Čt 11:00 - 15:00', 'Pá 11:00 - 13:30']), outlet('KA')],
    } as never);
    render(<MenuPopoverContent dayIso={DAY} onClose={vi.fn()} />);
    const hours = screen.getByTestId('outlet-hours');
    expect(hours.textContent).toContain('Po-Čt 11:00 - 15:00');
    expect(hours.textContent).toContain('Pá 11:00 - 13:30');
    expect(
      screen.getByText('Jídlo X').compareDocumentPosition(hours) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('shows nothing for a canteen whose page gave no hours', () => {
    useAppStore.setState({ menu: [outlet('X', [])] } as never);
    render(<MenuPopoverContent dayIso={DAY} onClose={vi.fn()} />);
    expect(screen.queryByTestId('outlet-hours')).not.toBeInTheDocument();
  });
});
