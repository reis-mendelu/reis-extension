import { Check, ChevronRight } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { pluralSuffix } from '../../../utils/plural';
import type { GroupNeed } from '../../../services/registration/requirements';

export function groupLabel(need: GroupNeed, t: (k: string) => string): string {
  if (need.group.wholePlan) return t('registration.groupWhole');
  if (need.group.kind === 'required') return t('registration.groupRequired');
  if (need.group.kind === 'elective') return t('registration.groupElective');
  return t('registration.groupOptional');
}

/** "chybí 2 předměty" / "chybí 3 kr." / "nic nechybí" (decision 17: always with its unit). */
export function NeedChip({ need }: { need: GroupNeed }) {
  const { t, language } = useTranslation();
  if (need.coveredByCurrent) {
    return <span className="text-sm font-medium text-base-content/70">{t('registration.nothingToAdd')}</span>;
  }
  if (need.missing === 0) {
    if (need.unit === null && need.group.kind === 'optional') {
      return <span className="text-sm text-base-content/70">{t('registration.optional')}</span>;
    }
    // Green on the glyph only: text-success fails AA on base-100 in the light theme.
    return (
      <span className="inline-flex items-center gap-1 text-sm font-medium text-base-content/80">
        <Check size={14} className="text-success" aria-hidden />
        {t('registration.nothingMissing')}
      </span>
    );
  }
  const text =
    need.unit === 'credits'
      ? t('registration.missingCredits', { count: need.missing })
      : t(`registration.missingSubjects${pluralSuffix(language, need.missing)}`, { count: need.missing });
  const urgent = need.dueNow;
  return (
    // The red is on the dot, not the words: text-error on base-100 fails AA (verify-ui).
    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${urgent ? 'text-base-content' : 'text-base-content/70'}`}>
      {urgent && <span className="size-2 flex-shrink-0 rounded-full bg-error" aria-hidden />}
      {text}
    </span>
  );
}

export function needSubline(need: GroupNeed, t: (k: string, p?: Record<string, string | number>) => string) {
  if (need.group.kind === 'required') return t('registration.requiredAuto');
  if (need.group.wholePlan) {
    if (need.coveredByCurrent) return t('registration.coveredBy', { name: need.coveredByCurrent });
    return need.dueNow ? t('registration.wholeNow') : t('registration.wholeLater');
  }
  if (need.group.subPlan) return t('registration.fromZamerani');
  return null;
}

interface Props {
  needs: GroupNeed[] | null;
  semester: number | null;
  loading: boolean;
  onOpenGroup: (index: number) => void;
}

/** "Na N. semestr potřebuješ": one line per IS group, each opening Přidat (decision 2). */
export function RegistrationNeedsCard({ needs, semester, loading, onOpenGroup }: Props) {
  const { t } = useTranslation();
  return (
    <section data-testid="registration-needs" className="flex-shrink-0">
      <h2 className="mb-1.5 px-1 text-sm font-semibold text-base-content/70">
        {semester ? t('registration.needsTitle', { semester }) : t('registration.needsTitleNoSemester')}
      </h2>
      <div className="overflow-hidden rounded-2xl border border-base-300 bg-base-100">
        {!needs && (
          <div className="px-4 py-3 text-sm text-base-content/70">
            {loading ? t('registration.needsLoading') : t('registration.needsFailed')}
          </div>
        )}
        {needs?.map((need, i) => {
          const sub = needSubline(need, t);
          return (
            <button
              key={need.index}
              type="button"
              onClick={() => onOpenGroup(need.index)}
              className={`flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left ${i > 0 ? 'border-t border-base-content/10' : ''}`}
            >
              <div className="min-w-0 flex-1">
                <div className="font-medium text-base-content">{groupLabel(need, t)}</div>
                {sub && <div className="text-xs text-base-content/70">{sub}</div>}
              </div>
              <NeedChip need={need} />
              <ChevronRight size={16} className="flex-shrink-0 text-base-content/40" aria-hidden />
            </button>
          );
        })}
      </div>
    </section>
  );
}
