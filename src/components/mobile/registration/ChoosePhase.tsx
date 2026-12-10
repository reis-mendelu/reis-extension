import { useState } from 'react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useWideViewport } from '../../../hooks/ui/useWideViewport';
import { useAppStore } from '../../../store/useAppStore';
import type { ArchRow } from '../../../api/registration/types';
import type { PathItem } from '../../../services/registration/choosePath';
import { AddEntry } from './AddEntry';
import { ChoosePath, Legend } from './ChoosePath';
import { opensAtOf } from './pathText';
import { GroupBody, type GroupTarget } from './GroupBody';
import { NoPlanCard, YourPicks } from './NoPlanCard';
import { RegistrationSearch } from './RegistrationSearch';
import { pragueDate, pragueTime } from './format';
import type { useRegistrationView } from './useRegistrationView';

type View = ReturnType<typeof useRegistrationView>;

/** "Vyber předměty" with when the picks go out (mockup P1a, P1e). */
export function ChooseHeading({ view }: { view: View }) {
  const { t } = useTranslation();
  const at = opensAtOf(view);
  return (
    <div className="px-1">
      <h1 className="text-3xl font-bold text-base-content">{t('registration.chooseTitle')}</h1>
      <p className="mt-1 text-base text-base-content/80">
        {at === null
          ? t('registration.chooseSubNow')
          : t('registration.chooseSubAt', { date: pragueDate(at), time: pragueTime(at) })}
      </p>
    </div>
  );
}

/**
 * Výběr (mockup P1a, P1e, iPad-vyber). The path of the semester's groups; on
 * the iPad the open group beside it. When IS's plan cannot be read, the search
 * and the picks stay: nothing on this screen ever blocks a pick (rule 2).
 */
export function ChoosePhase({
  view,
  onRemoveArch,
}: {
  view: View;
  onRemoveArch: (row: ArchRow) => void;
}) {
  const { t } = useTranslation();
  const wide = useWideViewport();
  const openSport = useAppStore((s) => s.openRegistrationSport);
  const { r, needs } = view;
  const first = needs?.find((n) => n.missing > 0 && n.dueNow && !n.coveredByCurrent);
  const [picked, setPicked] = useState<GroupTarget | null>(null);
  const target: GroupTarget = picked ?? first?.index ?? view.zameraniGroup ?? 'extra';

  if (!needs) {
    return (
      <>
        <ChooseHeading view={view} />
        {r.planLoading || (!r.plan && r.loading) ? (
          <p className="px-1 text-sm text-base-content/70">{t('registration.needsLoading')}</p>
        ) : (
          <NoPlanCard />
        )}
        <RegistrationSearch placeholder={t('registration.searchPlaceholderAdd')} />
        <YourPicks onRemoveArch={onRemoveArch} />
        <Legend at={opensAtOf(view)} />
      </>
    );
  }

  const path = (onSelect?: (item: PathItem) => void) => (
    <>
      <ChooseHeading view={view} />
      <AddEntry />
      <ChoosePath
        view={view}
        selected={onSelect ? (target === 'extra' ? 'extra' : `g${target}`) : undefined}
        onSelect={onSelect}
      />
    </>
  );
  if (!wide) return path();
  return (
    <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6">
      <div className="flex flex-col gap-4">
        {path((item) =>
          item.kind === 'sport' ? openSport() : setPicked(item.need?.index ?? 'extra')
        )}
      </div>
      <div className="flex flex-col gap-4">
        <GroupBody target={target} view={view} onRemoveArch={onRemoveArch} embedded />
      </div>
    </div>
  );
}
