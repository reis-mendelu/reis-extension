import { AlertTriangle } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { WaitingPicksCard, iconDot } from './WaitingPicksCard';
import { PhaseHeading, card } from './PhaseParts';

/**
 * Neodešlo se (mockup P3d): the 5 s ran out. Nothing was lost: the picks wait
 * for Zkusit znovu in the bar, or for IS itself.
 */
export function UnsentPhase({ now }: { now: number }) {
  const { t } = useTranslation();
  return (
    <>
      <PhaseHeading title={t('registration.unsentHeading')} />
      <section
        data-testid="registration-unsent"
        className={`${card} flex flex-col items-center px-4 py-5 text-center`}
      >
        <span className={`${iconDot} size-14 bg-warning/20 text-warning`}>
          <AlertTriangle size={26} aria-hidden />
        </span>
        <h2 className="mt-3 text-2xl font-bold text-base-content">
          {t('registration.unsentCardTitle')}
        </h2>
        <p className="mt-1 text-base text-base-content/80">{t('registration.unsentCardBody')}</p>
      </section>
      <WaitingPicksCard at={null} now={now} />
    </>
  );
}
