import { useState } from 'react';
import { Sheet } from '../primitives/Sheet';
import { SheetHeader } from '../primitives/SheetHeader';
import { useTranslation } from '../../../hooks/useTranslation';
import type { ArchRow } from '../../../api/registration/types';
import { useRegistrationView } from './useRegistrationView';
import { RegistrationStepper } from './RegistrationStepper';
import { GroupBody } from './GroupBody';
import { GroupBar } from './GroupBar';
import { RemoveArchSheet } from './RemoveArchSheet';
import { groupLabel } from './needText';

/**
 * A requirement group on its own screen, opened from the Výběr path (mockup
 * P1b), or Navíc, the search for any subject (P1c, no `group`). Hotovo goes
 * back to the path; it is an outline while the group misses something.
 */
export function RegistrationAddSheet({ group, onClose }: { group?: number; onClose: () => void }) {
  const { t } = useTranslation();
  const view = useRegistrationView();
  const [removing, setRemoving] = useState<ArchRow | null>(null);
  const need = group === undefined ? null : view.needs?.find((n) => n.index === group);
  const semester = view.r.plan?.semester;
  const title = need ? groupLabel(need, t) : t('registration.groupExtra');
  const subtitle = need
    ? semester
      ? t('registration.groupScreenSub', { semester })
      : undefined
    : t('registration.extraScreenSub');

  return (
    <Sheet size="full" variant="screen" onClose={onClose}>
      <div data-testid="registration-add-screen" className="flex flex-1 flex-col overflow-hidden">
        <SheetHeader title={title} subtitle={subtitle} onBack={onClose} />
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pb-32 pt-1">
            <RegistrationStepper phase={view.phase.phase} />
            {group !== undefined && !need ? (
              <p className="px-1 text-sm text-base-content/70">
                {t(view.r.planLoading ? 'registration.needsLoading' : 'registration.needsFailed')}
              </p>
            ) : (
              <GroupBody
                target={need ? need.index : 'extra'}
                view={view}
                onRemoveArch={setRemoving}
              />
            )}
          </div>
        </div>
        <GroupBar view={view} need={need ?? null} onDone={onClose} />
      </div>
      {removing && <RemoveArchSheet row={removing} onClose={() => setRemoving(null)} />}
    </Sheet>
  );
}
