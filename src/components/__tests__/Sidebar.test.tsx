import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Sidebar } from '../Sidebar';
import { mainItems } from '../Menu/MainItems';
import { trackFeatureSignal } from '../../api/featureUsage';

vi.mock('../../api/featureUsage', () => ({ trackFeatureSignal: vi.fn() }));

describe('Sidebar', () => {
  it('clicking the logo goes to calendar', () => {
    const onViewChange = vi.fn();
    render(
      <Sidebar
        currentView="exams"
        onViewChange={onViewChange}
        items={[{ id: 'dashboard', label: 'Přehled', icon: <span /> }]}
      />
    );
    const logoButton = screen.getAllByRole('button')[0]!;
    fireEvent.click(logoButton);
    expect(onViewChange).toHaveBeenCalledWith('calendar');
  });

  it('has a first-class "Starý IS" item that opens the old-IS view', () => {
    const onViewChange = vi.fn();
    const items = mainItems('1', '2', (k) => (k === 'sidebar.isPages' ? 'Starý IS' : k), 'cz');
    render(<Sidebar currentView="calendar" onViewChange={onViewChange} items={items} />);
    fireEvent.click(screen.getByRole('button', { name: /Starý IS/ }));
    expect(onViewChange).toHaveBeenCalledWith('oldIs');
  });

  it('marks the old-IS item active while that view is open', () => {
    const items = mainItems('1', '2', (k) => (k === 'sidebar.isPages' ? 'Starý IS' : k), 'cz');
    render(<Sidebar currentView="oldIs" onViewChange={() => {}} items={items} />);
    expect(screen.getByRole('button', { name: /Starý IS/ }).className).toContain('bg-primary/10');
  });

  // How the student got to the map (spec 2026-12-10): its own item, and only it.
  it('counts map_from_tab on the map item, not on another', () => {
    const onViewChange = vi.fn();
    const items = [
      { id: 'map', label: 'Mapa', icon: <span /> },
      { id: 'exams', label: 'Zkoušky', icon: <span /> },
    ];
    render(<Sidebar currentView="calendar" onViewChange={onViewChange} items={items} />);
    fireEvent.click(screen.getByRole('button', { name: /Zkoušky/ }));
    expect(trackFeatureSignal).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Mapa/ }));
    expect(onViewChange).toHaveBeenCalledWith('map');
    expect(trackFeatureSignal).toHaveBeenCalledTimes(1);
    expect(trackFeatureSignal).toHaveBeenCalledWith('map_from_tab');
  });
});
