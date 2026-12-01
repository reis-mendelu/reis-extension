import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { Session } from '@supabase/supabase-js';
import { useAppStore } from '../../../store/useAppStore';
import { AdminConsole } from '../AdminConsole';

// The console mounts a real MapCanvas on desktop. Leaflet needs a laid-out DOM
// that jsdom does not provide, and none of these assertions are about the map,
// so stub the pane out.
vi.mock('../AdminConsoleMap', () => ({ AdminConsoleMap: () => <div data-testid="console-map" /> }));

const SESSION = { user: { email: 'admin@supef.cz' } } as unknown as Session;

const loggedIn = (over: Partial<ReturnType<typeof useAppStore.getState>> = {}) =>
  useAppStore.setState({
    language: 'cz',
    adminConsoleOpen: true,
    adminSession: SESSION,
    adminRole: 'association',
    adminAssociationId: 'supef',
    adminActiveAssociationId: 'supef',
    societyMapEvents: [],
    composerOpen: false,
    isTouch: false,
    isNarrow: false,
    ...over,
  });

// The Statistiky tab of the desktop console, apart from AdminConsole.test.tsx for length.
describe('AdminConsole Statistiky', () => {
  beforeEach(() => {
    useAppStore.setState({
      language: 'cz',
      adminSession: null,
      adminRole: null,
      adminAssociationId: null,
      adminActiveAssociationId: null,
      adminConsoleOpen: true,
      societyMapEvents: [],
      composerOpen: false,
      isTouch: false,
      isNarrow: false,
      devPhoneOverride: null,
    });
  });

  // The statistics aggregate is reIS-wide, same reasoning as the suggestions
  // inbox (AdminConsole.test.tsx): a society login must not see it.
  it('shows no statistics tab for a society login', () => {
    loggedIn({ adminRole: 'association' });
    render(<AdminConsole />);
    expect(screen.queryByRole('tab', { name: 'Statistiky' })).toBeNull();
  });

  it('gives a reIS admin a statistics tab', () => {
    loggedIn({ adminRole: 'reis_admin', adminAssociationId: null, adminActiveAssociationId: null });
    render(<AdminConsole />);
    expect(screen.getByRole('tab', { name: 'Statistiky' })).toBeInTheDocument();
  });

  // Statistiky is a page, not a pane. The charts need the width, and the map
  // answers none of the questions on that tab — so it gives up its half.
  it('gives Statistiky the full width and drops the map', () => {
    loggedIn({ adminRole: 'reis_admin', adminAssociationId: null, adminActiveAssociationId: null });
    const { container } = render(<AdminConsole />);
    expect(screen.getByTestId('console-map')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Statistiky' }));

    expect(screen.queryByTestId('console-map')).toBeNull();
    expect(container.querySelector('aside')!.className).toContain('w-full');
  });

  // Spec 2026-12-01, Q26: one card, daily installs per school, on top of the
  // page. Desktop console only (schoolInstallsIsDesktopOnly.test.ts).
  it('shows installs per school at the top of Statistiky', () => {
    loggedIn({
      adminRole: 'reis_admin',
      adminAssociationId: null,
      adminActiveAssociationId: null,
      adminSchoolInstalls: {
        schools: [{ school: 'czu', today: 12, d7: 40, d30: 77 }],
      },
    } as never);
    render(<AdminConsole />);
    expect(screen.queryByRole('region', { name: 'Instalace podle školy' })).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Statistiky' }));

    expect(screen.getByRole('region', { name: 'Instalace podle školy' })).toBeInTheDocument();
    expect(screen.getByText('ČZU')).toBeInTheDocument();
  });

  // The panel's ↻ is the page's refresh: on the desktop it must reload the
  // installs card above the panel too, not only the panel's own numbers.
  it('refreshes installs per school with the rest of Statistiky', () => {
    const loadAdminStats = vi.fn(async () => {});
    const loadAdminSchoolInstalls = vi.fn(async () => {});
    loggedIn({
      adminRole: 'reis_admin',
      adminAssociationId: null,
      adminActiveAssociationId: null,
      adminStats: {
        today: 1,
        d7: 1,
        d30: 1,
        daily: [{ day: '2026-12-01', active: 1, newDevices: 1, returningDevices: 0 }],
        byPlatform: [],
        byFaculty: [],
        day: null,
      },
      adminStatsLoading: false,
      loadAdminStats,
      loadAdminSchoolInstalls,
    } as never);
    render(<AdminConsole />);
    fireEvent.click(screen.getByRole('tab', { name: 'Statistiky' }));
    loadAdminStats.mockClear();
    loadAdminSchoolInstalls.mockClear();

    fireEvent.click(screen.getByRole('button', { name: 'Obnovit' }));

    expect(loadAdminStats).toHaveBeenCalledTimes(1);
    expect(loadAdminSchoolInstalls).toHaveBeenCalledTimes(1);
  });

  it('gives the width back when leaving Statistiky', () => {
    loggedIn({ adminRole: 'reis_admin', adminAssociationId: null, adminActiveAssociationId: null });
    const { container } = render(<AdminConsole />);
    fireEvent.click(screen.getByRole('tab', { name: 'Statistiky' }));

    fireEvent.click(screen.getByRole('tab', { name: /Akce/ }));

    expect(screen.getByTestId('console-map')).toBeInTheDocument();
    expect(container.querySelector('aside')!.className).toContain('w-96');
  });
});
