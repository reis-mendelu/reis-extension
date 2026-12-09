import { useState } from 'react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import type { GroupNeed } from '../../../services/registration/requirements';
import { isExchange, zameraniApplies } from '../../../services/registration/subPlan';
import { NeedChip } from './RegistrationNeedsCard';
import { groupLabel, needSubline } from './needText';
import { RegistrationSubjectRow } from './RegistrationSubjectRow';
import { ExchangeRow } from './ExchangeRow';
import { GroupProgress } from './GroupProgress';
import { IsRuleBox } from './PlanNotes';
import { ZameraniChooser } from './ZameraniChooser';
import type { useZameraniFilter } from './useZameraniFilter';

interface Props {
  need: GroupNeed;
  zam: ReturnType<typeof useZameraniFilter>;
  /** The student's specializace from IS, when the sub-plan is one (mockup 7a). */
  specializace: string | null;
  /** The plan comment's elective rules, for the one card they are shown in. */
  rules?: string[];
}

/**
 * One requirement group in Přidat, with "chybí N" (mockup 2a/2b, rows 5–7). A
 * group met without the student's picks collapses to its title (Ukázat
 * předměty opens it); one their own pick meets stays open ("v pořádku").
 */
export function RegistrationGroupCard({ need, zam, specializace, rules = [] }: Props) {
  const { t } = useTranslation();
  const picks = useAppStore((s) => s.registration.picks);
  const arch = useAppStore((s) => s.registration.page?.arch ?? []);
  const add = useAppStore((s) => s.addRegistrationPick);
  const [opened, setOpened] = useState(false);
  /** Změnit reopens the chooser over the current picks (mockup row 2, PlanZam). */
  const [editing, setEditing] = useState(false);
  const { group } = need;
  const hasZam = zameraniApplies(group, zam.groupHasZamerani(group.subjects), specializace);
  const choose = hasZam && (zam.needsChoice || editing);
  const listed = hasZam ? group.subjects.filter(zam.visible) : group.subjects;
  const taken = (code: string) =>
    picks.some((p) => p.code === code) || arch.some((a) => a.code === code);
  // An exchange subject already taken keeps its own row, so it can be seen and removed.
  const shown = listed.filter((s) => !isExchange(s) || taken(s.code));
  const exchange = listed.filter((s) => isExchange(s) && !taken(s.code));
  const remaining = shown.filter((s) => !taken(s.code));
  const sub = needSubline(need, t, specializace !== null);
  const collapsed =
    need.tone === 'met' &&
    need.min !== null &&
    need.picked === 0 &&
    group.kind !== 'required' &&
    !opened;
  // "Přidat zbývající N": when what is left is exactly what is still missing.
  const fillAll =
    !choose &&
    !need.coveredByCurrent &&
    need.unit === 'subjects' &&
    need.missing > 0 &&
    remaining.length === need.missing;

  return (
    <section
      data-testid="registration-group"
      className="flex-shrink-0 overflow-hidden rounded-2xl border border-base-300 bg-base-100"
    >
      <div className="flex items-start gap-3 px-4 pb-2 pt-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-base-content">{groupLabel(need, t)}</h2>
          {sub && <p className="text-xs text-base-content/70">{sub}</p>}
          {hasZam && !choose && zam.pickedNames.length > 0 && (
            <p className="mt-0.5 text-xs text-base-content/70">
              {t('registration.yourZamerani', { names: zam.pickedNames.join(', ') })}{' '}
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="link -my-[15px] inline-flex min-h-11 items-center align-middle font-medium text-base-content"
              >
                {t('registration.change')}
              </button>
            </p>
          )}
        </div>
        {choose ? (
          <span className="text-sm font-semibold text-base-content/80">
            {t('registration.zameraniFirst')}
          </span>
        ) : (
          <NeedChip need={need} />
        )}
      </div>
      {!choose && <GroupProgress need={need} />}
      {rules.length > 0 && (
        <div className="px-4 pb-2">
          <IsRuleBox rules={rules} />
        </div>
      )}
      {choose ? (
        <ZameraniChooser
          zameranis={zam.zameranis}
          picks={zam.picks}
          minimum={zam.minimum}
          onToggle={zam.togglePick}
          onDone={editing ? () => setEditing(false) : undefined}
        />
      ) : collapsed ? (
        <button
          type="button"
          onClick={() => setOpened(true)}
          className="min-h-11 w-full border-t border-base-content/10 px-4 text-left text-sm font-medium text-base-content/80"
        >
          {t('registration.showSubjects')}
        </button>
      ) : (
        <>
          {shown.map((s, i) => (
            <RegistrationSubjectRow
              key={s.code}
              subject={s}
              tag={hasZam ? zam.labelOf(s.code) : null}
              first={i === 0}
            />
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
        </>
      )}
    </section>
  );
}
