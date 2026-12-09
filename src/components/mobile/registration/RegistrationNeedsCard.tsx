import { Check, ChevronRight } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { pluralSuffix } from '../../../utils/plural';
import type { GroupNeed } from '../../../services/registration/requirements';
import { groupLabel, needSubline } from './needText';

/**
 * "chybí 2 předměty" / "chybí 3 kr." / "nic nechybí" (decision 17: always with
 * its unit). The colour is on the dot, never the words: text-error and
 * text-warning on base-100 fail AA (verify-ui). Amber: this semester's group;
 * red: a whole-plan group due in this, the last, semester; none: not due yet.
 */
export function NeedChip({ need }: { need: GroupNeed }) {
  const { t, language } = useTranslation();
  if (need.coveredByCurrent) {
    return (
      <span className="text-sm font-medium text-base-content/70">
        {t('registration.nothingToAdd')}
      </span>
    );
  }
  if (need.tone === null) {
    return <span className="text-sm text-base-content/70">{t('registration.optional')}</span>;
  }
  if (need.tone === 'met' || need.tone === 'ok') {
    return (
      <span className="inline-flex items-center gap-1 text-sm font-medium text-base-content/80">
        <Check size={14} className="text-success" aria-hidden />
        {t(need.tone === 'ok' ? 'registration.okPicked' : 'registration.nothingMissing')}
      </span>
    );
  }
  const text =
    need.unit === 'credits'
      ? t('registration.missingCredits', { count: need.missing })
      : t(`registration.missingSubjects${pluralSuffix(language, need.missing)}`, {
          count: need.missing,
        });
  const dot = need.tone === 'urgent' ? 'bg-error' : need.tone === 'short' ? 'bg-warning' : null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-sm font-semibold ${dot ? 'text-base-content' : 'text-base-content/70'}`}
    >
      {dot && <span className={`size-2 flex-shrink-0 rounded-full ${dot}`} aria-hidden />}
      {text}
    </span>
  );
}

interface Props {
  needs: GroupNeed[] | null;
  semester: number | null;
  loading: boolean;
  /** The specializace from IS, when the sub-plan is one: its groups say so. */
  specializace: string | null;
  onOpenGroup: (index: number) => void;
}

/** "Na N. semestr potřebuješ": one line per IS group, each opening Přidat (decision 2). */
export function RegistrationNeedsCard({
  needs,
  semester,
  loading,
  specializace,
  onOpenGroup,
}: Props) {
  const { t } = useTranslation();
  return (
    <section data-testid="registration-needs" className="flex-shrink-0">
      <h2 className="mb-1.5 px-1 text-sm font-semibold text-base-content/70">
        {semester
          ? t('registration.needsTitle', { semester })
          : t('registration.needsTitleNoSemester')}
      </h2>
      <div className="overflow-hidden rounded-2xl border border-base-300 bg-base-100">
        {!needs && (
          <div className="px-4 py-3 text-sm text-base-content/70">
            {loading ? t('registration.needsLoading') : t('registration.needsFailed')}
          </div>
        )}
        {needs?.map((need, i) => {
          const sub = needSubline(need, t, specializace !== null);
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
