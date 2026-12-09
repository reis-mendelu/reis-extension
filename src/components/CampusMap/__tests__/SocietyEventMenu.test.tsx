import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { toast } from 'sonner';
import { useAppStore } from '../../../store/useAppStore';
import { BUNDLED_SOCIETIES } from '../../../data/societies';
import { SocietyEventMenu } from '../SocietyEventMenu';

vi.mock('sonner', () => ({ toast: vi.fn() }));
vi.mock('../../../services/storage', () => ({
  IndexedDBService: { get: vi.fn(), set: vi.fn().mockResolvedValue(undefined) },
}));

/**
 * RE-010's quiet ⋯ on an event's card: hide or mute an own society, add one
 * that is not, every choice with Zpět. Shared by the map and the calendar on
 * both trees, so one test covers all four.
 */
const menu = (id: string) => render(<SocietyEventMenu society={BUNDLED_SOCIETIES[id]!} />);
const open = () => fireEvent.click(screen.getByTestId('society-event-menu'));
const items = () => screen.getAllByRole('menuitem').map((b) => b.textContent);
const undo = () => {
  const opts = vi.mocked(toast).mock.lastCall?.[1] as unknown as {
    action: { onClick: () => void };
  };
  opts.action.onClick();
};

describe('SocietyEventMenu', () => {
  beforeEach(() => {
    vi.mocked(toast).mockReset();
    useAppStore.setState({
      societies: BUNDLED_SOCIETIES,
      societyPrefs: {},
      userFaculty: 'AF',
      userProgramme: 'B-ZOO',
      isErasmus: false,
      impersonation: null,
      language: 'cz',
    });
  });

  it('is closed until the ⋯ is tapped', () => {
    menu('usaf');
    expect(screen.queryByRole('menu')).toBeNull();
    open();
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('an own society: notifications off first, then hide; Zpět puts it back', () => {
    menu('usaf');
    open();
    expect(items()).toEqual(['Vypnout jen upozornění od USAF', 'Skrýt akce spolku USAF']);
    fireEvent.click(screen.getByText('Skrýt akce spolku USAF'));
    expect(useAppStore.getState().societyPrefs).toEqual({ usaf: 'hidden' });
    expect(vi.mocked(toast).mock.lastCall?.[0]).toBe(
      'Akce spolku USAF jsou skryté. Změnit to můžeš v nastavení.'
    );
    expect(vi.mocked(toast).mock.lastCall?.[1]).toMatchObject({ duration: 6000 });
    expect(screen.queryByRole('menu')).toBeNull();
    undo();
    expect(useAppStore.getState().societyPrefs).toEqual({});
  });

  it("another faculty's society can be added, from the map's card or the calendar's", () => {
    menu('au_frrms');
    open();
    expect(items()).toEqual(['Zobrazovat akce AU FRRMS v kalendáři']);
    fireEvent.click(screen.getByRole('menuitem'));
    expect(useAppStore.getState().societyPrefs).toEqual({ au_frrms: 'all' });
  });

  it('a partner and reIS show no ⋯', () => {
    menu('ey');
    menu('reis');
    expect(screen.queryByTestId('society-event-menu')).toBeNull();
  });
});
