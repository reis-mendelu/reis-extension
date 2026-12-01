import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useAppStore } from '../../useAppStore';
import { page, PIZZERIA } from '../../../test/fixtures/menuPage';
import type { OutletMenu } from '../../../types/menuTypes';

vi.mock('../../../api/menu', () => ({ fetchMenu: vi.fn() }));
vi.mock('../../../api/menzaHoursAdmin', () => ({
  saveMenzaHours: vi.fn(),
  clearMenzaHours: vi.fn(),
}));
import { fetchMenu as apiFetchMenu } from '../../../api/menu';
import { saveMenzaHours, clearMenzaHours } from '../../../api/menzaHoursAdmin';

const X: OutletMenu = {
  outlet: 'X',
  hours: ['Po-Čt 11:00 - 15:00', 'Pá 11:00 - 13:30'],
  days: [],
};
const DOOR = { cz: ['Po-Čt 8:00 - 15:00 výdej pizzy 10:00 - 14:20'], en: [] };

/** The hours an admin's override changes the Pizza tab to, as the store shows them. */
const shownPizza = () => useAppStore.getState().pizzeria!.hours;

describe('createMenuSlice — hours a reIS admin set', () => {
  beforeEach(() => {
    vi.mocked(apiFetchMenu).mockReset();
    vi.mocked(saveMenzaHours).mockReset().mockResolvedValue(true);
    vi.mocked(clearMenzaHours).mockReset().mockResolvedValue(true);
    useAppStore.setState({
      menu: null,
      pizzeria: null,
      menuLoading: false,
      menuError: false,
      menuLanguage: null,
      demoMode: false,
      language: 'cz',
      menuScrapedHours: {},
      menzaHoursOverrides: {},
    } as never);
  });

  it('shows an override in place of SKM’s hours and keeps SKM’s for the console', async () => {
    vi.mocked(apiFetchMenu).mockResolvedValue({
      ...page([X], PIZZERIA),
      overrides: { Pizza: DOOR },
    });
    await useAppStore.getState().fetchMenu();
    expect(shownPizza()).toEqual(DOOR.cz);
    expect(useAppStore.getState().menu![0]!.hours).toEqual(X.hours);
    expect(useAppStore.getState().menuScrapedHours.Pizza).toEqual(PIZZERIA.hours);
  });

  it('keeps the overrides it had when the answer is unknown', async () => {
    vi.mocked(apiFetchMenu).mockResolvedValue({
      ...page([X], PIZZERIA),
      overrides: { Pizza: DOOR },
    });
    await useAppStore.getState().fetchMenu();
    useAppStore.setState({ menuLanguage: null } as never);
    vi.mocked(apiFetchMenu).mockResolvedValue({ ...page([X], PIZZERIA), overrides: null });
    await useAppStore.getState().fetchMenu();
    expect(shownPizza()).toEqual(DOOR.cz);
  });

  it('applies a saved override at once, and gives SKM’s hours back when it is cleared', async () => {
    vi.mocked(apiFetchMenu).mockResolvedValue({ ...page([X], PIZZERIA), overrides: {} });
    await useAppStore.getState().fetchMenu();

    expect(await useAppStore.getState().setMenzaHours('Pizza', DOOR)).toBe(true);
    expect(saveMenzaHours).toHaveBeenCalledWith('Pizza', DOOR);
    expect(shownPizza()).toEqual(DOOR.cz);

    expect(await useAppStore.getState().setMenzaHours('Pizza', null)).toBe(true);
    expect(clearMenzaHours).toHaveBeenCalledWith('Pizza');
    expect(shownPizza()).toEqual(PIZZERIA.hours);
    expect(useAppStore.getState().menzaHoursOverrides).toEqual({});
  });

  it('changes nothing when the write failed', async () => {
    vi.mocked(apiFetchMenu).mockResolvedValue({ ...page([X], PIZZERIA), overrides: {} });
    await useAppStore.getState().fetchMenu();
    vi.mocked(saveMenzaHours).mockResolvedValue(false);
    expect(await useAppStore.getState().setMenzaHours('Pizza', DOOR)).toBe(false);
    expect(shownPizza()).toEqual(PIZZERIA.hours);
    expect(useAppStore.getState().menzaHoursOverrides).toEqual({});
  });
});
