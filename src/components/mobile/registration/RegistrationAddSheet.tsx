import { useState } from 'react';
import { Search } from 'lucide-react';
import { Sheet } from '../primitives/Sheet';
import { SheetHeader } from '../primitives/SheetHeader';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { pluralSuffix } from '../../../utils/plural';
import { useRegistrationView } from './useRegistrationView';
import { useZameraniFilter } from './useZameraniFilter';
import { RegistrationGroupCard } from './RegistrationGroupCard';
import { RegistrationSubjectRow } from './RegistrationSubjectRow';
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
  const search = useAppStore((s) => s.searchRegistrationSubjects);
  const [query, setQuery] = useState('');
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
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                void search(query);
              }}
              className="flex flex-shrink-0 items-center gap-2 rounded-2xl border border-base-300 bg-base-100 px-3"
            >
              <Search size={16} className="text-base-content/60" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('registration.searchPlaceholder')}
                aria-label={t('registration.searchPlaceholder')}
                className="min-h-11 flex-1 bg-transparent text-base text-base-content outline-none"
              />
            </form>
            {r.searchQuery && (
              <section className="flex-shrink-0 overflow-hidden rounded-2xl border border-base-300 bg-base-100">
                {r.searchLoading && (
                  <div className="px-4 py-3 text-sm text-base-content/70">
                    {t('registration.searching')}
                  </div>
                )}
                {!r.searchLoading && r.searchResults?.length === 0 && (
                  <div className="px-4 py-3 text-sm text-base-content/70">
                    {t('registration.searchEmpty')}
                  </div>
                )}
                {!r.searchLoading &&
                  r.searchResults?.map((s, i) => (
                    <RegistrationSubjectRow key={s.addValue} subject={s} first={i === 0} />
                  ))}
              </section>
            )}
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
              {!view.needs
                ? t(r.planLoading ? 'registration.needsLoading' : 'registration.needsFailed')
                : missing > 0
                  ? t(`registration.barMissing${pluralSuffix(language, missing)}`, {
                      count: missing,
                    })
                  : t('registration.barAllSet')}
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
