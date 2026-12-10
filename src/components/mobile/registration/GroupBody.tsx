import { useTranslation } from '../../../hooks/useTranslation';
import type { ArchRow } from '../../../api/registration/types';
import { choosePath } from '../../../services/registration/choosePath';
import { AddEntry } from './AddEntry';
import { RegistrationGroupCard } from './RegistrationGroupCard';
import { RegistrationSearch } from './RegistrationSearch';
import { ZameraniPicker } from './ZameraniPicker';
import { PlanNotes } from './PlanNotes';
import { groupLabel } from './needText';
import { pathSub } from './pathText';
import type { useRegistrationView } from './useRegistrationView';

type View = ReturnType<typeof useRegistrationView>;
/** A group by its index in IS's plan, or Navíc (the search). */
export type GroupTarget = number | 'extra';

function Heading({ title, sub }: { title: string; sub: string | null }) {
  return (
    <div className="px-1">
      <h1 className="text-3xl font-bold text-base-content">{title}</h1>
      {sub && <p className="mt-1 text-base text-base-content/80">{sub}</p>}
    </div>
  );
}

/**
 * One group's body, in its own screen on the phone and beside the path on the
 * iPad (mockup P1b, P1c, iPad-vyber): the zaměření as cards, any other group
 * as its subjects, Navíc as the search.
 */
export function GroupBody({
  target,
  view,
  onRemoveArch,
  embedded,
}: {
  target: GroupTarget;
  view: View;
  onRemoveArch: (row: ArchRow) => void;
  /** Beside the path on the iPad, whose own "Přidat jiný předmět" is enough. */
  embedded?: boolean;
}) {
  const { t, language } = useTranslation();
  if (target === 'extra') {
    return (
      <>
        <Heading title={t('registration.searchTitle')} sub={t('registration.searchSub')} />
        <RegistrationSearch autoFocus />
      </>
    );
  }
  const need = view.needs?.find((n) => n.index === target);
  if (!need) return null;
  if (target === view.zameraniGroup && view.zameranis && need.unit === 'zamerani') {
    return (
      <>
        <Heading
          title={t('registration.zamPickTitle', { count: view.zameranis.minimum })}
          sub={t('registration.zamPickSub')}
        />
        {!embedded && <AddEntry />}
        <ZameraniPicker summary={view.zameranis} arch={view.arch} onRemoveArch={onRemoveArch} />
      </>
    );
  }
  // The plan comment's rule goes with the elective groups (mockup 7d).
  const rules = view.studyPlan?.comment?.elective ?? [];
  const item = choosePath({ needs: [need], arch: [], picks: [], sportCodes: new Set() })[0]!;
  return (
    <>
      <Heading
        title={groupLabel(need, t)}
        sub={pathSub(item, t, language, view.specializace !== null)}
      />
      {!embedded && <AddEntry />}
      <PlanNotes specializace={need.group.subPlan ? view.specializace : null} rules={[]} />
      <RegistrationGroupCard need={need} rules={need.group.kind === 'elective' ? rules : []} />
    </>
  );
}
