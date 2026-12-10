import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import type { GroupNeed } from '../../../services/registration/requirements';
import { isExchange } from '../../../services/registration/subPlan';
import { RegistrationSubjectRow } from './RegistrationSubjectRow';
import { ExchangeRow } from './ExchangeRow';
import { GroupProgress } from './GroupProgress';
import { IsRuleBox } from './PlanNotes';

const NONE: never[] = [];

interface Props {
  need: GroupNeed;
  /** The plan comment's elective rules, IS's own words (decision 20). */
  rules?: string[];
}

/**
 * A group's subjects on its own screen (mockup P1a → a group): each with
 * Přidat or Odebrat, and "Přidat zbývající N" when what is left is exactly
 * what is missing. The zaměření group has its cards instead (ZameraniPicker).
 */
export function RegistrationGroupCard({ need, rules = [] }: Props) {
  const { t } = useTranslation();
  const picks = useAppStore((s) => s.registration.picks);
  const arch = useAppStore((s) => s.registration.page?.arch ?? NONE);
  const add = useAppStore((s) => s.addRegistrationPick);
  const { group } = need;
  const taken = (code: string) =>
    picks.some((p) => p.code === code) || arch.some((a) => a.code === code);
  // An exchange subject already taken keeps its own row, so it can be seen and removed.
  const shown = group.subjects.filter((s) => !isExchange(s) || taken(s.code));
  const exchange = group.subjects.filter((s) => isExchange(s) && !taken(s.code));
  const remaining = shown.filter((s) => !taken(s.code));
  const fillAll =
    !need.coveredByCurrent &&
    need.unit === 'subjects' &&
    need.missing > 0 &&
    remaining.length === need.missing;

  return (
    <>
      {rules.length > 0 && <IsRuleBox rules={rules} />}
      <section
        data-testid="registration-group"
        className="flex-shrink-0 overflow-hidden rounded-2xl border border-base-300 bg-base-100"
      >
        <GroupProgress need={need} />
        {shown.map((s, i) => (
          <RegistrationSubjectRow key={s.code} subject={s} first={i === 0} />
        ))}
        {exchange.length > 0 && <ExchangeRow subjects={exchange} first={shown.length === 0} />}
        {fillAll && (
          <div className="border-t border-base-content/10 px-4 py-2.5">
            <button
              type="button"
              onClick={() => remaining.forEach((s) => add(s))}
              className="btn btn-primary btn-sm min-h-11 w-full"
            >
              {t('registration.addRemaining', { count: remaining.length })}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
