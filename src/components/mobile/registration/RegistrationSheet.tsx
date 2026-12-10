import { useState } from 'react';
import { Sheet } from '../primitives/Sheet';
import { SheetHeader } from '../primitives/SheetHeader';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import type { ArchRow } from '../../../api/registration/types';
import { useRegistrationView } from './useRegistrationView';
import { SignedOutBanner } from './SignedOutBanner';
import { ChoosePhase } from './ChoosePhase';
import { SendingPhase } from './SendingPhase';
import { UnsentPhase } from './UnsentPhase';
import { ResultPhase } from './ResultPhase';
import { QueuePhase } from './QueuePhase';
import { RemoveArchSheet } from './RemoveArchSheet';
import { ExemptionSheet } from './ExemptionSheet';
import { SportCreditWarning } from './sport/SportCreditWarning';
import { useScreenHold } from './useScreenHold';
import { splitIsTime } from './format';
import { RegistrationStepper } from './RegistrationStepper';
import { RegistrationBar } from './RegistrationBar';
import { WaitPhase } from './WaitPhase';
import { LastMinutes } from './LastMinutes';
import { useScreenSignal } from '../../../hooks/useScreenSignal';

/**
 * Registrace: one screen, phase by phase (Dominik 2026-12-10, mockup P1–P4).
 * A stepper on top (Výběr → Čekání → Odeslání → V pořadí → Rozvrh), the
 * phase's own body, and a bottom bar. The phase is derived from the slice
 * (`registrationPhase.ts`); the screen hold lives here, so it survives every
 * change of phase.
 */
export function RegistrationSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const view = useRegistrationView();
  const patch = useAppStore((s) => s.patchRegistration);
  const [removing, setRemoving] = useState<ArchRow | null>(null);
  const { r, banner, now, phase, nextPickAt } = view;
  // The top of the registration funnel (spec 2026-12-10). Phone/iPad only.
  useScreenSignal('screen_registration');

  // Decision 13: on from the last 15 minutes until every waiting pick is sent.
  // Decided from the picks, not the banner: an earlier refusal on screen must
  // not let the phone lock before the next send.
  const screenHeld = useScreenHold({
    sending: r.send.phase === 'sending',
    nextPickAt,
    now,
  });

  const period = r.page?.windows[0]?.period ?? '';
  const end = view.lastEnd ? splitIsTime(view.lastEnd).date : '';
  const semester = r.plan?.semester ?? null;
  const subtitle = !period
    ? undefined
    : semester
      ? t('registration.subtitlePhase', { period, semester })
      : t('registration.subtitle', { period, end });
  const waiting = phase.phase === 'wait' && nextPickAt !== null;
  const choosing = phase.phase === 'choose';

  return (
    <Sheet size="full" variant="screen" onClose={onClose}>
      <div data-testid="registration-screen" className="flex flex-1 flex-col overflow-hidden">
        <SheetHeader title={t('registration.title')} subtitle={subtitle} onBack={onClose} />
        <div className="flex-1 overflow-y-auto">
          <div
            data-phase={phase.phase}
            className={`mx-auto flex max-w-2xl flex-col gap-4 px-4 pb-32 pt-1 ${choosing ? 'md:max-w-6xl' : ''}`}
          >
            <div className="mx-auto w-full max-w-2xl">
              <RegistrationStepper phase={phase.phase} warn={r.send.phase === 'unsent'} />
            </div>
            {banner.kind === 'signedOut' && <SignedOutBanner at={banner.at} />}
            {waiting && phase.lastMinutes && (
              <LastMinutes
                at={nextPickAt}
                now={now}
                screenHeld={screenHeld}
                phoneClock={r.clockFromPhone}
                onEdit={() => patch({ choice: 'editing', choiceAt: now })}
              />
            )}
            {waiting && !phase.lastMinutes && <WaitPhase view={view} at={nextPickAt} />}
            {choosing && (
              <>
                <ChoosePhase view={view} onRemoveArch={setRemoving} />
                <SportCreditWarning />
              </>
            )}
            {phase.phase === 'send' &&
              (r.send.phase === 'sending' ? (
                <SendingPhase view={view} />
              ) : r.send.phase === 'unsent' ? (
                <UnsentPhase now={now} />
              ) : (
                <ResultPhase view={view} onRemoveArch={setRemoving} />
              ))}
            {phase.phase === 'queue' && (
              <>
                <QueuePhase view={view} onRemoveArch={setRemoving} />
                <SportCreditWarning />
              </>
            )}
          </div>
        </div>
        <RegistrationBar view={view} />
      </div>
      {removing && <RemoveArchSheet row={removing} onClose={() => setRemoving(null)} />}
      <ExemptionSheet />
    </Sheet>
  );
}
