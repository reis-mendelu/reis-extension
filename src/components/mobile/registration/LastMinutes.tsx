import { AlertTriangle, Sun } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { LAST_MINUTES_MS } from '../../../services/registration/registrationPhase';
import { minSec, pragueTime } from './format';
import { WaitingPicksCard } from './WaitingPicksCard';

const R = 88;
const C = 2 * Math.PI * R;

interface Props {
  at: number;
  now: number;
  /** The screen really is held (not just asked for): only then the green chip. */
  screenHeld: boolean;
  phoneClock: boolean;
  onEdit: () => void;
}

/**
 * The last 15 minutes (mockup P2b): a ring counting down, one instruction, and
 * whether the screen is kept on. Nothing to tap but Upravit výběr.
 */
export function LastMinutes({ at, now, screenHeld, phoneClock, onEdit }: Props) {
  const { t } = useTranslation();
  const left = Math.max(0, at - now);
  const arc = C * Math.min(1, left / LAST_MINUTES_MS);
  return (
    <>
      <section
        data-testid="registration-last-minutes"
        className="flex flex-shrink-0 flex-col items-center pt-2 text-center"
      >
        <div className="relative size-56">
          <svg viewBox="0 0 200 200" className="size-full -rotate-90" aria-hidden>
            <circle
              cx="100"
              cy="100"
              r={R}
              fill="none"
              strokeWidth="12"
              stroke="currentColor"
              className="text-base-content/10"
            />
            <circle
              cx="100"
              cy="100"
              r={R}
              fill="none"
              strokeWidth="12"
              strokeLinecap="round"
              stroke="currentColor"
              strokeDasharray={`${arc} ${C}`}
              className="text-primary"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-sm text-base-content/70">{t('registration.lastSendIn')}</span>
            <span className="text-3xl font-bold tabular-nums text-base-content">
              {minSec(left)}
            </span>
            <span className="text-sm text-base-content/70">
              {t('registration.lastAt', { time: pragueTime(at) })}
            </span>
          </div>
        </div>
        <p className="mt-4 text-2xl font-bold text-base-content">
          {t('registration.lastKeepOpen')}
        </p>
        {/* A live region: the chip changes if the phone lets the screen go. */}
        <div role="status" className="mt-3">
          {screenHeld ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-sm font-medium text-base-content">
              <Sun size={14} className="text-success" aria-hidden />
              {t('registration.screenHeldChip')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1 text-sm font-medium text-base-content">
              <AlertTriangle size={14} className="text-warning" aria-hidden />
              {t('registration.screenManualChip')}
            </span>
          )}
        </div>
        {phoneClock && (
          <p className="mt-2 text-xs text-base-content/70">{t('registration.phoneClock')}</p>
        )}
      </section>
      <WaitingPicksCard at={at} now={now} />
      <button
        type="button"
        onClick={onEdit}
        className="btn btn-link min-h-11 self-center text-base text-base-content/80"
      >
        {t('registration.editChoice')}
      </button>
    </>
  );
}
