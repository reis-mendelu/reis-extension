import { Users } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import {
  useSettingsSocieties,
  SOCIETY_PREF_ORDER,
  SOCIETY_PREF_LABEL,
} from '../../../hooks/useSettingsSocieties';
import type { SocietyPref } from '../../../utils/societyPrefs';

/**
 * The extension's "Spolky v kalendáři" (RE-010), in the profile popup beside
 * the hidden lessons: the phone's `SocietyCalendarRows`, sized for a mouse.
 */
export function SocietyCalendarSection() {
  const { t } = useTranslation();
  const { rows, set } = useSettingsSocieties();
  if (rows.length === 0) return null;
  return (
    <div className="py-1">
      <div className="flex items-center gap-2 px-1 py-2">
        <Users size={16} className="text-base-content/50" />
        <span className="text-xs opacity-70">{t('societyPrefs.settingsTitle')}</span>
      </div>
      <div className="flex flex-col gap-1 px-1">
        {rows.map(({ society, state }) => (
          <label key={society.id} className="flex items-center gap-2 pl-6">
            <span className="min-w-0 flex-1 truncate text-xs font-semibold">{society.name}</span>
            <select
              value={state}
              onChange={(e) => set(society.id, e.target.value as SocietyPref)}
              aria-label={society.name}
              className="select select-xs w-auto shrink-0"
            >
              {SOCIETY_PREF_ORDER.map((p) => (
                <option key={p} value={p}>
                  {t(SOCIETY_PREF_LABEL[p])}
                </option>
              ))}
            </select>
          </label>
        ))}
        <p className="pl-6 text-[10px] opacity-50">{t('societyPrefs.settingsNote')}</p>
      </div>
    </div>
  );
}
