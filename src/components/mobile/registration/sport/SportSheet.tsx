import { Sheet } from '../../primitives/Sheet';
import { SheetHeader } from '../../primitives/SheetHeader';
import { useTranslation } from '../../../../hooks/useTranslation';
import { SportRulesCard } from './SportRulesCard';
import { SportPickedList } from './SportPickedList';
import { SportPlaces } from './SportPlaces';
import { barText, notFoundText } from './sportText';
import { useSportView } from './useSportView';
import { RegistrationStepper } from '../RegistrationStepper';
import { AddEntry } from '../AddEntry';
import { useRegistrationView } from '../useRegistrationView';
import { pickOpensAt } from '../../../../services/registration/opensAt';
import { pragueDate, pragueTime } from '../format';

/**
 * Sport, opened from the Výběr path (decision 21, mockup P1d): "Chceš
 * sport?", when a pick goes out, the rules, what is picked with its credit,
 * and every other sport by place. Hotovo returns to the path.
 */
export function SportSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const view = useSportView();
  const reg = useRegistrationView();
  // When a sport picked now goes out: CSA's own window (mockup P1d).
  const at = pickOpensAt({ faculty: 'CSA', openAt: null }, reg.windows, reg.now);
  const goes =
    at === null || at <= reg.now
      ? t('registrationSport.goesNow')
      : t('registrationSport.goesAt', { date: pragueDate(at), time: pragueTime(at) });
  const picked = view.mine.filter((m) => view.sem.picks.includes(m.code));
  const subtitle = [view.period, t('registrationSport.subtitle', { count: view.offered.length })]
    .filter(Boolean)
    .join(' · ');
  return (
    <Sheet size="full" variant="screen" onClose={onClose}>
      <div data-testid="registration-sport-screen" className="flex flex-1 flex-col overflow-hidden">
        <SheetHeader title={t('registrationSport.title')} subtitle={subtitle} onBack={onClose} />
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pb-32 pt-1">
            <RegistrationStepper phase={reg.phase.phase} />
            <div className="px-1">
              <h1 className="text-3xl font-bold text-base-content">
                {t('registrationSport.heading')}
              </h1>
              <p className="mt-1 text-base text-base-content/80">{goes}</p>
            </div>
            <AddEntry />
            <SportRulesCard view={view} />
            {view.notFound && (
              <div
                role="status"
                className="rounded-2xl bg-warning/15 px-4 py-3 text-sm text-base-content"
              >
                {notFoundText(t, view.notFound)}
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
