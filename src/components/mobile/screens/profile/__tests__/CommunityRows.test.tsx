import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useAppStore } from '../../../../../store/useAppStore';
import { trackFeatureSignal } from '../../../../../api/featureUsage';
import { openExternal } from '../../../../../mobile/openExternal';
import { CommunityRows } from '../CommunityRows';

vi.mock('../../../../../api/featureUsage', () => ({ trackFeatureSignal: vi.fn() }));
vi.mock('../../../../../mobile/openExternal', () => ({
  openExternal: vi.fn(() => Promise.resolve()),
}));

// The phone's half of "your programme's Discord", which lives in Profil, not
// under Předměty (Tonda, 2026-11-29: only informatics students use Discord).
// The extension's half is Sidebar/Profile/CommunityLinks. Who sees it is the
// `study_aids` row, decided on the device, exactly as the Předměty links are.
const audiences = {
  'mendelu-app': ['pef'],
  'discord-b-oi': ['pef:B-OI'],
  'discord-b-aii': ['pef:B-AII'],
};

describe('CommunityRows (phone Profil)', () => {
  beforeEach(() => {
    vi.mocked(trackFeatureSignal).mockClear();
    vi.mocked(openExternal).mockClear();
    useAppStore.setState({
      language: 'cz',
      studyAids: audiences,
      userFaculty: 'PEF',
      userProgramme: 'B-OI',
      isErasmus: false,
      impersonation: null,
    } as never);
  });

  it("shows a B-OI student their programme's Discord, and only that one", () => {
    render(<CommunityRows />);
    expect(screen.getByRole('button', { name: /Discord · Otevřená informatika/ })).toBeVisible();
    expect(screen.queryByRole('button', { name: /Administrace/ })).toBeNull();
    // mendelu.app stays under Předměty.
    expect(screen.queryByRole('button', { name: /Studijní opory/ })).toBeNull();
  });

  it('hands the invite to openExternal and counts the tap under the programme label', () => {
    render(<CommunityRows />);
    fireEvent.click(screen.getByRole('button', { name: /Discord · Otevřená informatika/ }));
    expect(openExternal).toHaveBeenCalledWith('https://discord.gg/fN9XrTqmVf');
    expect(trackFeatureSignal).toHaveBeenCalledWith('study_aids_click_discord_b_oi');
  });

  it('shows a B-AII student the administrace server only', () => {
    useAppStore.setState({ userProgramme: 'B-AII' } as never);
    render(<CommunityRows />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /Discord · Administrace/ }));
    expect(openExternal).toHaveBeenCalledWith('https://discord.gg/THue2RgVr2');
    expect(trackFeatureSignal).toHaveBeenCalledWith('study_aids_click_discord_b_aii');
  });

  it('renders nothing, and counts nothing, for another programme', () => {
    useAppStore.setState({ userProgramme: 'B-FYT' } as never);
    const { container } = render(<CommunityRows />);
    expect(container.firstChild).toBeNull();
    expect(trackFeatureSignal).not.toHaveBeenCalled();
  });

  it('follows the admin console: switched off, it disappears', () => {
    useAppStore.setState({ studyAids: {} } as never);
    const { container } = render(<CommunityRows />);
    expect(container.firstChild).toBeNull();
  });
});
