import type { AppSlice } from '../types';
import { IndexedDBService } from '../../services/storage';
import { nextPrefs, type SocietyPref, type SocietyPrefs } from '../../utils/societyPrefs';
import type { Viewer } from '../../utils/eventAudience';

export interface SocietyPrefsSlice {
  /** Only the societies whose choice differs from their default (utils/societyPrefs). */
  societyPrefs: SocietyPrefs;
  hydrateSocietyPrefs: () => Promise<void>;
  /**
   * The state first, the write after it; returns what was there, for Zpět.
   * The viewer comes from the caller (`useViewer`): importing it here would
   * close a cycle through the store.
   */
  setSocietyPref: (societyId: string, pref: SocietyPref, viewer: Viewer) => SocietyPrefs;
  /** Zpět: puts back exactly what `setSocietyPref` returned. */
  restoreSocietyPrefs: (prefs: SocietyPrefs) => void;
}

const KEY = 'society_prefs';

/**
 * The student's per-society choices (RE-010, adding one: Dominik 9 Dec).
 * Local and only local, like hidden lessons: `meta.society_prefs` in
 * IndexedDB, nothing sent. The app and the extension are separate devices,
 * each with its own choices. RE-010 asked for them on the student's account,
 * but reIS has no account and sends nothing about a student's interests
 * (CLAUDE.md, "What reIS still sends"), so that is a decision for Dominik, not
 * a migration.
 */
export const createSocietyPrefsSlice: AppSlice<SocietyPrefsSlice> = (set, get) => {
  const save = (prefs: SocietyPrefs) => {
    set({ societyPrefs: prefs });
    void IndexedDBService.set('meta', KEY, prefs).catch(() => {});
  };
  return {
    societyPrefs: {},

    hydrateSocietyPrefs: async () => {
      try {
        const stored = await IndexedDBService.get('meta', KEY);
        // Only if no choice landed while IndexedDB was answering.
        if (isPrefs(stored) && Object.keys(get().societyPrefs).length === 0) {
          set({ societyPrefs: stored });
        }
      } catch {
        // Nothing stored yet: every society keeps its default.
      }
    },

    setSocietyPref: (societyId, pref, viewer) => {
      const before = get().societyPrefs;
      save(nextPrefs(before, societyId, pref, get().societies, viewer));
      return before;
    },

    restoreSocietyPrefs: (prefs) => save(prefs),
  };
};

const PREFS = new Set<unknown>(['all', 'calendar', 'hidden']);
function isPrefs(v: unknown): v is SocietyPrefs {
  return (
    !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((p) => PREFS.has(p))
  );
}
