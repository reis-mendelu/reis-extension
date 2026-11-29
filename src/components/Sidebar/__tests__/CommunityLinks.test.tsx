import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useAppStore } from '../../../store/useAppStore';
import { trackFeatureSignal } from '../../../api/featureUsage';
import { CommunityLinks } from '../Profile/CommunityLinks';

vi.mock('../../../api/featureUsage', () => ({ trackFeatureSignal: vi.fn() }));

// The extension's half of "your programme's Discord", which lives in the
// profile popup, not under Předměty (Tonda, 2026-11-29). The phone's half is
// mobile/screens/profile/CommunityRows. Who sees it is the `study_aids` row.
const audiences = {
  'mendelu-app': ['pef'],
  'discord-b-oi': ['pef:B-OI'],
  'discord-b-aii': ['pef:B-AII'],
};

describe('CommunityLinks (extension profile popup)', () => {
  beforeEach(() => {
    vi.mocked(trackFeatureSignal).mockClear();
    useAppStore.setState({
      language: 'cz',
      studyAids: audiences,
      userFaculty: 'PEF',
      userProgramme: 'B-OI',
      isErasmus: false,
      impersonation: null,
    } as never);
  });

  it("links a B-OI student to their programme's Discord in a new tab, and to no other", () => {
    render(<CommunityLinks />);
    const link = screen.getByRole('link', { name: /Discord · Otevřená informatika/ });
    expect(link).toHaveAttribute('href', 'https://discord.gg/fN9XrTqmVf');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(screen.queryByRole('link', { name: /Administrace/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /Studijní opory/ })).toBeNull();
  });

  it('links a B-AII student to the administrace server only', () => {
    useAppStore.setState({ userProgramme: 'B-AII' } as never);
    render(<CommunityLinks />);
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Discord · Administrace/ })).toHaveAttribute(
      'href',
      'https://discord.gg/THue2RgVr2'
    );
  });

  it('counts a click and a middle-click under the programme label, never a right-click', () => {
    render(<CommunityLinks />);
    const link = screen.getByRole('link', { name: /Discord · Otevřená informatika/ });
    fireEvent(link, new MouseEvent('auxclick', { bubbles: true, button: 2 }));
    expect(trackFeatureSignal).not.toHaveBeenCalled();
    fireEvent(link, new MouseEvent('auxclick', { bubbles: true, button: 1 }));
    expect(trackFeatureSignal).toHaveBeenCalledWith('study_aids_click_discord_b_oi');
    vi.mocked(trackFeatureSignal).mockClear();
    fireEvent.click(link);
    expect(trackFeatureSignal).toHaveBeenCalledWith('study_aids_click_discord_b_oi');
  });

  it('renders nothing, and counts nothing, for another programme', () => {
    useAppStore.setState({ userProgramme: 'B-FYT' } as never);
    const { container } = render(<CommunityLinks />);
    expect(container.firstChild).toBeNull();
    expect(trackFeatureSignal).not.toHaveBeenCalled();
  });

  it('follows the admin console: switched off, it disappears', () => {
    useAppStore.setState({ studyAids: {} } as never);
    const { container } = render(<CommunityLinks />);
    expect(container.firstChild).toBeNull();
  });
});
