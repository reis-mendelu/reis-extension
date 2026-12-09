import { Users } from 'lucide-react';
import { useTranslation } from '../../../../hooks/useTranslation';
import {
  useSettingsSocieties,
  SOCIETY_PREF_ORDER,
  SOCIETY_PREF_LABEL,
} from '../../../../hooks/useSettingsSocieties';
import type { SocietyPref } from '../../../../utils/societyPrefs';

/**
 * Nastavení's "Spolky v kalendáři" on the phone and iPad (RE-010): each of
 * the student's societies with Vše / Jen kalendář / Skryto. The extension's
 * popup has the same list (`SocietyCalendarSection`). Renders nothing while
 * the student has no society, which before IS data arrives is everyone.
 */
export function SocietyCalendarRows() {
  const { t } = useTranslation();
  const { rows, set } = useSettingsSocieties();
  if (rows.length === 0) return null;
  return (
    <section aria-label={t('societyPrefs.settingsTitle')} className="pt-2">
      <div className="flex items-center gap-3 px-4 pb-1 pt-2">
        <Users size={16} className="flex-shrink-0 text-base-content/50" />
        <span className="text-xs font-bold uppercase tracking-wider text-base-content/60">
          {t('societyPrefs.settingsTitle')}
        </span>
      </div>
      {rows.map(({ society, state }) => (
        <label key={society.id} className="flex min-h-11 items-center gap-3 py-1 pl-11 pr-4">
          <span className="min-w-0 flex-1 truncate text-md font-medium">{society.name}</span>
          <select
            value={state}
            onChange={(e) => set(society.id, e.target.value as SocietyPref)}
            aria-label={society.name}
            className="select select-sm w-auto shrink-0"
          >
            {SOCIETY_PREF_ORDER.map((p) => (
              <option key={p} value={p}>
                {t(SOCIETY_PREF_LABEL[p])}
              </option>
            ))}
          </select>
        </label>
      ))}
      <p className="px-4 pl-11 pt-1 text-xs text-base-content/60">
        {t('societyPrefs.settingsNote')}
      </p>
    </section>
  );
}
