import { Sheet } from '../../primitives/Sheet';
import { SheetHeader } from '../../primitives/SheetHeader';
import { useTranslation } from '../../../../hooks/useTranslation';
import { SportRulesCard } from './SportRulesCard';
import { SportPickedList } from './SportPickedList';
import { SportPlaces } from './SportPlaces';
import { barText } from './sportText';
import { useSportView } from './useSportView';

/**
 * Sport, opened from its card in Přidat (decision 21, mockup 8a–8c): the
 * rules, what is picked with its credit, and every other sport by place.
 * Hotovo returns to Přidat.
 */
export function SportSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const view = useSportView();
  const picked = view.mine.filter((m) => view.sem.picks.includes(m.code));
  const subtitle = [view.period, t('registrationSport.subtitle', { count: view.offered.length })]
    .filter(Boolean)
    .join(' · ');
  return (
    <Sheet size="full" variant="screen" onClose={onClose}>
      <div data-testid="registration-sport-screen" className="flex flex-1 flex-col overflow-hidden">
        <SheetHeader title={t('registrationSport.title')} subtitle={subtitle} onBack={onClose} />
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pb-32 pt-2">
            <SportRulesCard view={view} />
            {view.notFound && (
              <div
                role="status"
                className="rounded-2xl bg-warning/15 px-4 py-3 text-sm text-base-content"
              >
                {t('registrationSport.notFound', { name: view.notFound })}
              </div>
            )}
            <SportPickedList view={view} />
            <SportPlaces view={view} />
          </div>
        </div>
        <div className="border-t border-base-content/10 bg-base-100 px-4 pb-[calc(0.75rem_+_var(--safe-bottom,0px))] pt-3">
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-base-content">
                {picked.length
                  ? t('registrationSport.barPicked', { name: picked.map((p) => p.name).join(', ') })
                  : t('registrationSport.barNothing')}
              </div>
              <div className="text-xs text-base-content/70">{barText(t, view)}</div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className={`btn min-h-11 px-6 ${picked.length ? 'btn-primary' : 'btn-outline'}`}
            >
              {t('registration.done')}
            </button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
