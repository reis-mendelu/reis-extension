import { useTranslation } from '../../../hooks/useTranslation';
import { CSA_CREDIT_CODES, csaSportByCode } from '../../../data/csaSports';
import { choosePath } from '../../../services/registration/choosePath';
import type { RegSubject } from '../../../api/registration/types';
import { AddEntry } from './AddEntry';
import { RegistrationGroupCard } from './RegistrationGroupCard';
import { RegistrationSearch } from './RegistrationSearch';
import { RegistrationSubjectRow } from './RegistrationSubjectRow';
import { ZameraniPicker } from './ZameraniPicker';
import { PlanNotes } from './PlanNotes';
import { groupLabel } from './needText';
import { pathSub } from './pathText';
import type { useRegistrationView } from './useRegistrationView';

type View = ReturnType<typeof useRegistrationView>;
const isSport = (code: string) =>
  !!csaSportByCode(code) || (CSA_CREDIT_CODES as readonly string[]).includes(code);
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
  embedded,
}: {
  target: GroupTarget;
  view: View;
  /** Beside the path on the iPad, whose own "Přidat jiný předmět" is enough. */
  embedded?: boolean;
}) {
  const { t, language } = useTranslation();
  if (target === 'extra') {
    return (
      <>
        <Heading title={t('registration.searchTitle')} sub={t('registration.searchSub')} />
        {/* The one search field of Registrace (bug 6): on top, every other screen opens it. */}
        <RegistrationSearch autoFocus />
        {/* While searching, the hits carry their own Přidat/Odebrat: no second list. */}
        {view.r.searchQuery.trim() === '' && <ExtraRows view={view} />}
      </>
    );
  }
  const need = view.needs?.find((n) => n.index === target);
  if (!need) return null;
  const item = choosePath({ needs: [need], arch: [], picks: [], sportCodes: new Set() })[0]!;
  const heading = (
    <Heading
      title={groupLabel(need, t)}
      sub={pathSub(item, t, language, view.specializace !== null)}
    />
  );
  if (target === view.zameraniGroup && view.zameranis) {
    return (
      <>
        {heading}
        {!embedded && <AddEntry />}
        <p className="px-1 text-sm text-base-content/70">{t('registration.zamPickSub')}</p>
        <ZameraniPicker cards={view.zameranis} />
      </>
    );
  }
  // The plan comment's rule goes with the elective groups (mockup 7d).
  const rules = view.studyPlan?.comment?.elective ?? [];
  return (
    <>
      {heading}
      {!embedded && <AddEntry />}
      <PlanNotes specializace={need.group.subPlan ? view.specializace : null} rules={[]} />
      <RegistrationGroupCard need={need} rules={need.group.kind === 'elective' ? rules : []} />
    </>
  );
}

/**
 * Navíc's own subjects, above the search: what IS has and what waits outside
 * the plan's groups (a povinný repeat such as EBC-AOS too), each with
 * Odebrat, so nothing in IS is out of reach (Dominik 2026-12-10).
 */
function ExtraRows({ view }: { view: View }) {
  const item = choosePath({
    needs: view.needs ?? [],
    arch: view.arch,
    picks: view.r.picks,
    sportCodes: new Set([...view.arch, ...view.r.picks].map((s) => s.code).filter(isSport)),
  }).find((i) => i.kind === 'extra');
  const rows = (item?.rows ?? []).flatMap((row): RegSubject[] => {
    const pick = view.r.picks.find((p) => p.code === row.code);
    const a = view.arch.find((x) => x.code === row.code);
    if (pick) return [pick];
    return a ? [{ ...a, addValue: a.subjectId }] : [];
  });
  if (rows.length === 0) return null;
  return (
    <section
      data-testid="registration-extra-rows"
      className="flex-shrink-0 overflow-hidden rounded-2xl border border-base-300 bg-base-100"
    >
      {rows.map((s, i) => (
        <RegistrationSubjectRow key={s.code} subject={s} first={i === 0} />
      ))}
    </section>
  );
}
