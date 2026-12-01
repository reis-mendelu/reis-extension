import { useTranslation } from '../../hooks/useTranslation';
import { useAppStore } from '../../store/useAppStore';
import { MENZA_HOURS_KEYS } from '../../utils/menzaHours';
import { MenzaHoursRow } from './MenzaHoursRow';

/**
 * "Otevírací doby" (reis_admin only, inside Otázky on both console layouts).
 *
 * reIS shows each canteen's and the pizzeria's hours as SKM's page words them,
 * and SKM's page is not always right (1 December 2026: the pizzeria's door gave
 * výdej from 10:00 and Friday until 13:30, the page 10:30 and 13:00). Here an
 * admin types the hours that are true; they replace SKM's for every student
 * until the admin goes back to SKM's. SKM's current text is shown beside each,
 * so the day SKM's page is fixed is visible and the override can be dropped.
 */
export function MenzaHoursPanel() {
  const { t } = useTranslation();
  // Keyed by the loaded menu: the rows start from what was fetched, and an
  // empty first render would otherwise freeze them empty.
  const loaded = useAppStore((s) => s.menuFetchedAt);
  return (
    <section data-testid="admin-menza-hours" className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-base-content">{t('admin.menzaHours.title')}</h3>
      <p className="text-xs text-base-content/70">{t('admin.menzaHours.note')}</p>
      {loaded === null && (
        <p className="text-sm text-base-content/70">{t('admin.menzaHours.notLoaded')}</p>
      )}
      {loaded !== null &&
        MENZA_HOURS_KEYS.map((outlet) => (
          <MenzaHoursRow key={`${outlet}-${loaded}`} outlet={outlet} />
        ))}
    </section>
  );
}
