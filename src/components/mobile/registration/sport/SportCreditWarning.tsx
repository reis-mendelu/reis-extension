import { AlertTriangle } from 'lucide-react';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useAppStore } from '../../../../store/useAppStore';
import { csaSportByCode } from '../../../../data/csaSports';
import { notFoundText } from './sportText';
import { useSportView } from './useSportView';

/**
 * Registrace, decision 23 (mockup 8d): a sport IS already has without its
 * credit, while a credit is still to be had (for example one registered
 * straight in IS). "Nechat bez kreditu" is the same choice as "Bez kreditu"
 * and quiets it for the semester.
 */
export function SportCreditWarning() {
  const { t } = useTranslation();
  const view = useSportView();
  const addCredit = useAppStore((s) => s.addSportCredit);
  const optOut = useAppStore((s) => s.setSportCreditOptOut);
  if (!view.warning) return null;
  const name = csaSportByCode(view.warning.sport)?.name ?? view.warning.sport;
  return (
    <section
      data-testid="sport-credit-warning"
      className="flex-shrink-0 rounded-2xl border border-warning/50 bg-warning/10 px-4 py-3"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle size={18} className="mt-0.5 flex-shrink-0 text-warning" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-base-content">
            {t('registrationSport.warnTitle', { name })}
          </h2>
          <p className="mt-0.5 text-sm leading-snug text-base-content/80">
            {t('registrationSport.warnBody', { name })}
          </p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={view.resolving !== null}
          onClick={() => void addCredit()}
          className="btn btn-outline btn-sm min-h-11"
        >
          {t('registrationSport.addCredit')}
        </button>
        <button
          type="button"
          onClick={() => void optOut(true)}
          className="btn btn-ghost btn-sm min-h-11 text-base-content"
        >
          {t('registrationSport.keepWithout')}
        </button>
      </div>
      {view.notFound && (
        <p role="status" className="mt-2 text-sm text-base-content">
          {notFoundText(t, view.notFound)}
        </p>
      )}
    </section>
  );
}
