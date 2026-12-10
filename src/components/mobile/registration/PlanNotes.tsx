import { Info } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';

interface Props {
  specializace: string | null;
  /** The plan comment's elective rules, IS's own words (decision 20). */
  rules: string[];
}

/**
 * Above Přidat's cards: the specializace IS has on record (mockup 7a, "podle
 * IS", no Změnit), and the plan comment's rules (7d) when no elective card
 * takes them. Shown as IS's text, never checked by reIS.
 */
export function PlanNotes({ specializace, rules }: Props) {
  const { t } = useTranslation();
  if (!specializace && rules.length === 0) return null;
  return (
    <div className="flex flex-shrink-0 flex-col gap-2">
      {specializace && (
        <div
          data-testid="registration-specializace"
          className="flex items-center gap-2 rounded-2xl border border-base-300 bg-base-100 px-4 py-2.5"
        >
          <span className="min-w-0 flex-1 text-sm font-medium text-base-content">
            {t('registration.yourSpecializace', { name: specializace })}
          </span>
          <span className="rounded-full bg-base-content/10 px-2 py-0.5 text-xs font-medium text-base-content/80">
            {t('registration.byIs')}
          </span>
        </div>
      )}
      {rules.length > 0 && <IsRuleBox rules={rules} />}
    </div>
  );
}

/** IS's own words from the plan comment, marked "IS:" (decision 20; mockup 7d). */
export function IsRuleBox({ rules }: { rules: string[] }) {
  const { t } = useTranslation();
  return (
    <div
      data-testid="registration-is-rule"
      className="flex gap-2 rounded-2xl border border-base-content/10 bg-base-200 px-4 py-2.5 text-sm text-base-content/80"
    >
      <Info size={16} className="mt-0.5 flex-shrink-0 text-base-content/60" aria-hidden />
      <div className="flex flex-col gap-1">
        {rules.map((rule, i) => (
          <p key={i}>{t('registration.isReason', { reason: rule })}</p>
        ))}
        <p className="text-xs text-base-content/70">{t('registration.ruleUnchecked')}</p>
      </div>
    </div>
  );
}
