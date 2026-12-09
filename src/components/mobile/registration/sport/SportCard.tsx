import { ChevronRight, Dumbbell } from 'lucide-react';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useAppStore } from '../../../../store/useAppStore';
import { useSportView } from './useSportView';

/** Sport in Přidat (decision 21): one card that opens the Sport screen. */
export function SportCard() {
  const { t } = useTranslation();
  const open = useAppStore((s) => s.openRegistrationSport);
  const view = useSportView();
  // Until "Bez kreditu" is read, the card promises nothing it might not keep.
  const optOutLoaded = useAppStore((s) => s.registrationSport.optOutLoaded);
  const picked = view.mine.filter((m) => view.sem.picks.includes(m.code));
  return (
    <button
      type="button"
      data-testid="registration-sport-card"
      onClick={open}
      className="flex min-h-16 w-full flex-shrink-0 items-center gap-3 rounded-2xl border border-base-300 bg-base-100 px-4 py-3 text-left"
    >
      <Dumbbell size={20} className="flex-shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-base-content">{t('registrationSport.card')}</span>
        <span className="block text-xs text-base-content/70">
          {picked.length
            ? t('registrationSport.barPicked', { name: picked.map((p) => p.name).join(', ') })
            : // "s prvním 1 kredit" only when this semester still has a credit to give.
              t(
                optOutLoaded && view.plan.credit && !view.plan.present
                  ? 'registrationSport.cardHint'
                  : 'registrationSport.subtitle',
                { count: view.offered.length }
              )}
        </span>
      </span>
      <ChevronRight size={18} className="flex-shrink-0 text-base-content/40" aria-hidden />
    </button>
  );
}
