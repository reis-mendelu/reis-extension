import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MenuSheet } from '../MenuSheet';
import { useAppStore } from '../../../../store/useAppStore';
import type { OutletMenu } from '../../../../types/menuTypes';

const DAY = '2026-11-09'; // a Monday
const outlet = (name: string, hours?: string[]): OutletMenu => ({
  outlet: name,
  hours,
  days: [{ date: '9. 11. 2026', soup: null, mainDishes: [`Jídlo ${name}`] }],
});

/**
 * The canteens' opening hours on the phone/iPad tree: a muted block under the
 * dishes of the tab shown (the desktop popover has the same one:
 * MenuPopoverContent.hours.test). The sheet stacks every tab's panel in one
 * grid cell, so the hours of the others are in the DOM, aria-hidden.
 */
describe('MenuSheet — a canteen’s opening hours', () => {
  beforeEach(() => {
    useAppStore.setState({
      language: 'cz',
      pizzeria: null,
      userFaculty: 'PEF',
      venuePins: [],
    } as never);
  });

  it('shows the hours of the canteen, under its dishes', () => {
    useAppStore.setState({
      menu: [outlet('X', ['Po-Čt 11:00 - 15:00', 'Pá 11:00 - 13:30']), outlet('KA')],
    } as never);
    render(<MenuSheet dayIso={DAY} onClose={() => {}} />);
    const hours = screen.getAllByTestId('outlet-hours');
    expect(hours).toHaveLength(1);
    expect(hours[0]!.textContent).toContain('Po–Čt 11:00–15:00');
    expect(hours[0]!.textContent).toContain('Pá 11:00–13:30');
    // After the dish, not before it: the dishes are what the sheet is opened for.
    const dish = screen.getByText('Jídlo X');
    expect(dish.compareDocumentPosition(hours[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows nothing for a canteen whose page gave no hours, or a menu stored before the field', () => {
    useAppStore.setState({ menu: [outlet('X', []), outlet('KA')] } as never);
    render(<MenuSheet dayIso={DAY} onClose={() => {}} />);
    expect(screen.queryByTestId('outlet-hours')).not.toBeInTheDocument();
  });

  // SKM writes X as "11:00 - 15:00", JAK and KA as "11:00-14:00": the tabs
  // must not look like three different conventions.
  it('writes every canteen’s hours the same way, whatever SKM’s spacing', () => {
    useAppStore.setState({
      menu: [
        outlet('X', ['Po-Čt 11:00 - 15:00', 'Pá 11:00 - 13:30']),
        outlet('JAK', ['Po-Čt 11:00-14:00', 'Pá 11:00-13:30']),
        outlet('KA', ['Po-Čt 11:30-14:00', 'Pá 11:30-13:30']),
      ],
    } as never);
    render(<MenuSheet dayIso={DAY} onClose={() => {}} />);
    const shown = screen
      .getAllByTestId('outlet-hours')
      .map((h) => [...h.querySelectorAll('li')].map((li) => li.textContent));
    expect(shown).toEqual([
      ['Po–Čt 11:00–15:00', 'Pá 11:00–13:30'],
      ['Po–Čt 11:00–14:00', 'Pá 11:00–13:30'],
      ['Po–Čt 11:30–14:00', 'Pá 11:30–13:30'],
    ]);
  });
});
