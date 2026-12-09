import { Sheet } from '../primitives/Sheet';
import { SheetHeader } from '../primitives/SheetHeader';
import { useTranslation } from '../../../hooks/useTranslation';
import { barMissing } from './needText';
import { useRegistrationView } from './useRegistrationView';
import { useZameraniFilter } from './useZameraniFilter';
import { RegistrationGroupCard } from './RegistrationGroupCard';
import { RegistrationSearch } from './RegistrationSearch';
import { PlanNotes } from './PlanNotes';
import { SportCard } from './sport/SportCard';

/**
 * Přidat: search on top, then one card per requirement group IS sets for the
 * semester (decision 3, mockup 2a/2b). Hotovo returns to Registrace; it is an
 * outline button while something is still missing (decision 17).
 */
export function RegistrationAddSheet({ onClose }: { onClose: () => void }) {
  const { t, language } = useTranslation();
  const view = useRegistrationView();
  const zam = useZameraniFilter();
  const { r } = view;
  const missing = view.missing.length;
  // The comment's rule goes in the semester's elective card (mockup 7d), else above them all.
  const rules = view.studyPlan?.comment?.elective ?? [];
  const ruleCard = view.needs?.find((n) => n.group.kind === 'elective' && !n.group.wholePlan);

  return (
    <Sheet size="full" variant="screen" onClose={onClose}>
      <div data-testid="registration-add-screen" className="flex flex-1 flex-col overflow-hidden">
        <SheetHeader
          title={t('registration.addTitle')}
          subtitle={
            r.plan?.semester
              ? t('registration.addSubtitle', { semester: r.plan.semester })
              : undefined
          }
          onBack={onClose}
        />
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pb-32 pt-2">
            <RegistrationSearch />
            {!view.needs && (
              <div className="rounded-2xl border border-base-300 bg-base-100 px-4 py-3 text-sm text-base-content/70">
                {r.planLoading ? t('registration.needsLoading') : t('registration.needsFailed')}
              </div>
            )}
            {view.needs && (
              <PlanNotes specializace={view.specializace} rules={ruleCard ? [] : rules} />
            )}
            {view.needs?.map((need) => (
              <RegistrationGroupCard
                key={need.index}
                need={need}
                zam={zam}
                specializace={view.specializace}
                rules={need === ruleCard ? rules : []}
              />
            ))}
            <SportCard />
          </div>
        </div>
        <div className="border-t border-base-content/10 bg-base-100 px-4 pb-[calc(0.75rem_+_var(--safe-bottom,0px))] pt-3">
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <div className="min-w-0 flex-1 text-sm font-semibold text-base-content">
              <div className="line-clamp-2">
                {!view.needs
                  ? t(r.planLoading ? 'registration.needsLoading' : 'registration.needsFailed')
                  : missing > 0
                    ? barMissing(view.missing, t, language)
                    : t('registration.barAllSet')}
              </div>
              <div className="text-xs font-normal text-base-content/70">
                {t('registration.barCredits', { count: view.semesterCredits })}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className={`btn min-h-11 px-6 ${missing > 0 || !view.needs ? 'btn-outline' : 'btn-primary'}`}
            >
              {t('registration.done')}
            </button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
