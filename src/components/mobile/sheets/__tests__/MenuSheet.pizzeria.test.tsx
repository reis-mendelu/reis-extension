import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MenuSheet } from '../MenuSheet';
import { useAppStore } from '../../../../store/useAppStore';
import { PIZZERIA } from '../../../../test/fixtures/menuPage';
import type { OutletMenu } from '../../../../types/menuTypes';

const DAY = '2026-11-09'; // a Monday
const MENU: OutletMenu[] = ['X', 'KA', 'JAK'].map((outlet) => ({
  outlet,
  days: [{ date: '9. 11. 2026', soup: null, mainDishes: [`Jídlo ${outlet}`] }],
}));

const tabs = () =>
  within(screen.getByRole('group', { name: 'Výdejna' }))
    .getAllByRole('button')
    .map((b) => b.textContent);

/**
 * The pizzeria in the phone/iPad Jídelníček (student suggestion #39): one more
 * tab after the canteens, with its address first and the pizzas under
 * them. The desktop popover has the same tab: MenuPopoverContent.pizzeria.test.
 */
describe('MenuSheet — the pizzeria', () => {
  beforeEach(() => {
    useAppStore.setState({
      language: 'cz',
      menu: MENU,
      pizzeria: PIZZERIA,
      userFaculty: 'PEF',
      venuePins: [],
    } as never);
  });

  it('is the last tab', () => {
    render(<MenuSheet dayIso={DAY} onClose={() => {}} />);
    expect(tabs()).toEqual(['X', 'JAK', 'KA', 'Pizza']);
  });

  it('is no tab before the page has a pizzeria', () => {
    useAppStore.setState({ pizzeria: null } as never);
    render(<MenuSheet dayIso={DAY} onClose={() => {}} />);
    expect(tabs()).toEqual(['X', 'JAK', 'KA']);
  });

  it('shows the address and no opening hours', () => {
    render(<MenuSheet dayIso={DAY} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pizza' }));
    const panel = screen.getByTestId('menu-pizzeria');
    expect(within(panel).getByText('Zemědělská 1, Brno')).toBeInTheDocument();
    expect(within(panel).queryByText('Otevírací doba')).not.toBeInTheDocument();
    expect(panel.textContent).not.toMatch(/\d{1,2}:\d{2}/);
  });

  it('lists each pizza with the student price, address before pizzas', () => {
    render(<MenuSheet dayIso={DAY} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pizza' }));
    const panel = screen.getByTestId('menu-pizzeria');
    expect(within(panel).getByText('01. Pizza pollo')).toBeInTheDocument();
    expect(within(panel).getByText('86 Kč')).toBeInTheDocument();
    expect(within(panel).getByText('99 Kč')).toBeInTheDocument();
    const address = within(panel).getByText('Zemědělská 1, Brno');
    const first = within(panel).getByText('01. Pizza pollo');
    expect(address.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('the scrolling pizza list can be focused, so a keyboard reaches every pizza', () => {
    render(<MenuSheet dayIso={DAY} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pizza' }));
    const list = screen.getByRole('list', { name: 'Nabídka pizzerie' });
    expect(list).toHaveAttribute('tabindex', '0');
  });
});
