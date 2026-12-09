import { useState } from 'react';
import { Sheet } from '../primitives/Sheet';
import { SheetHeader } from '../primitives/SheetHeader';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { pluralSuffix } from '../../../utils/plural';
import type { ArchRow } from '../../../api/registration/types';
import { useRegistrationView } from './useRegistrationView';
import { RegistrationBanner } from './RegistrationBanner';
import { RegistrationNeedsCard } from './RegistrationNeedsCard';
import { RefusedList, RegisteredList, WaitingList } from './RegistrationRows';
import { RemoveArchSheet } from './RemoveArchSheet';
import { ExemptionSheet } from './ExemptionSheet';
import { SportCreditWarning } from './sport/SportCreditWarning';
import { useScreenHold } from './useScreenHold';
import { splitIsTime } from './format';

/**
 * Registrace: one screen in every state (decision 2, mockup rows 1 and 3).
 * Banner, what IS says is needed, Nepřidáno, Čeká na odeslání, Zaregistrované,
 * and one bottom bar with what is still missing and Přidat.
 */
export function RegistrationSheet({ onClose }: { onClose: () => void }) {
  const { t, language } = useTranslation();
  const view = useRegistrationView();
  const openAdd = useAppStore((s) => s.openRegistrationAdd);
  const [removing, setRemoving] = useState<ArchRow | null>(null);
  const { r, banner, now } = view;

  // Decision 13: on from the last 15 minutes until every waiting pick is sent.
  // Decided from the picks, not the banner: an earlier refusal on screen must
  // not let the phone lock before the next send.
  const screenHeld = useScreenHold({
    sending: r.send.phase === 'sending',
    nextPickAt: view.nextPickAt,
    now,
  });

  const period = r.page?.windows[0]?.period ?? '';
  const end = view.lastEnd ? splitIsTime(view.lastEnd).date : '';
  const missing = view.missing.length;

  return (
    <Sheet size="full" variant="screen" onClose={onClose}>
      <div data-testid="registration-screen" className="flex flex-1 flex-col overflow-hidden">
        <SheetHeader
          title={t('registration.title')}
          subtitle={period ? t('registration.subtitle', { period, end }) : undefined}
          onBack={onClose}
        />
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pb-32 pt-2">
            <RegistrationBanner
              banner={banner}
              now={now}
              studium={r.studium}
              screenHeld={screenHeld}
            />
            <RegistrationNeedsCard
              needs={view.needs}
              semester={r.plan?.semester ?? null}
              loading={r.planLoading || (!r.plan && r.loading)}
              specializace={view.specializace}
              onOpenGroup={() => openAdd()}
            />
            <RefusedList />
            <WaitingList />
            <SportCreditWarning />
            <RegisteredList onRemove={setRemoving} />
          </div>
        </div>
        <div className="border-t border-base-content/10 bg-base-100 px-4 pb-[calc(0.75rem_+_var(--safe-bottom,0px))] pt-3">
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-base-content">
                {!view.needs
                  ? t(r.planLoading ? 'registration.needsLoading' : 'registration.needsFailed')
                  : missing > 0
                    ? t(`registration.barMissing${pluralSuffix(language, missing)}`, {
                        count: missing,
                      })
                    : t('registration.barAllSet')}
              </div>
              <div className="text-xs text-base-content/70">
                {t('registration.barCredits', { count: view.semesterCredits })}
              </div>
            </div>
            <button
              type="button"
              data-testid="registration-add"
              onClick={openAdd}
              className="btn btn-primary min-h-11 px-5"
            >
              {t('registration.addSubjects')}
            </button>
          </div>
        </div>
      </div>
      {removing && <RemoveArchSheet row={removing} onClose={() => setRemoving(null)} />}
      <ExemptionSheet />
    </Sheet>
  );
}
