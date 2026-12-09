import { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useViewer } from './useViewer';
import { settingsSocieties, type SocietyPref } from '../utils/societyPrefs';

export const SOCIETY_PREF_ORDER: SocietyPref[] = ['all', 'calendar', 'hidden'];
export const SOCIETY_PREF_LABEL = {
  all: 'societyPrefs.stateAll',
  calendar: 'societyPrefs.stateCalendar',
  hidden: 'societyPrefs.stateHidden',
} as const;

/**
 * "Spolky v kalendáři" (RE-010), for the phone's Nastavení and the
 * extension's profile popup alike: the student's societies with their state,
 * and the setter. One hook, so the two lists cannot disagree.
 */
export function useSettingsSocieties() {
  const societies = useAppStore((s) => s.societies);
  const prefs = useAppStore((s) => s.societyPrefs);
  const setPref = useAppStore((s) => s.setSocietyPref);
  const viewer = useViewer();
  const rows = useMemo(
    () => settingsSocieties(societies, viewer, prefs),
    [societies, viewer, prefs]
  );
  return { rows, set: (id: string, pref: SocietyPref) => void setPref(id, pref, viewer) };
}
