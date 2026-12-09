import { describe, it, expect, beforeEach, vi } from 'vitest';
import { create } from 'zustand';
import { IndexedDBService } from '../../../services/storage';
import { BUNDLED_SOCIETIES } from '../../../data/societies';
import type { Society } from '../../../types/events';
import type { Viewer } from '../../../utils/eventAudience';
import { createSocietyPrefsSlice, type SocietyPrefsSlice } from '../createSocietyPrefsSlice';

vi.mock('../../../services/storage', () => ({
  IndexedDBService: { get: vi.fn(), set: vi.fn() },
}));

type S = SocietyPrefsSlice & { societies: Record<string, Society> };
const make = () =>
  create<S>()((...a) => ({
    societies: BUNDLED_SOCIETIES,
    ...(createSocietyPrefsSlice as never as (...x: unknown[]) => SocietyPrefsSlice)(...a),
  }));
const af: Viewer = { facultyKey: 'af', erasmus: false, exchange: false };

/** RE-010: a student's per-society choices, kept on the device and nowhere else. */
describe('createSocietyPrefsSlice', () => {
  beforeEach(() => {
    vi.mocked(IndexedDBService.get).mockReset();
    vi.mocked(IndexedDBService.set)
      .mockReset()
      .mockResolvedValue(undefined as never);
  });

  it('saves a choice to meta.society_prefs and hands back what was there, for Zpět', () => {
    const store = make();
    const before = store.getState().setSocietyPref('au_frrms', 'all', af);
    expect(before).toEqual({});
    expect(store.getState().societyPrefs).toEqual({ au_frrms: 'all' });
    expect(IndexedDBService.set).toHaveBeenLastCalledWith('meta', 'society_prefs', {
      au_frrms: 'all',
    });
    store.getState().restoreSocietyPrefs(before);
    expect(store.getState().societyPrefs).toEqual({});
  });

  it('reads what was saved, and ignores anything that is not a choice', async () => {
    vi.mocked(IndexedDBService.get).mockResolvedValue({ usaf: 'hidden' } as never);
    const store = make();
    await store.getState().hydrateSocietyPrefs();
    expect(store.getState().societyPrefs).toEqual({ usaf: 'hidden' });

    vi.mocked(IndexedDBService.get).mockResolvedValue({ usaf: 'muted' } as never);
    const other = make();
    await other.getState().hydrateSocietyPrefs();
    expect(other.getState().societyPrefs).toEqual({});
  });
});
