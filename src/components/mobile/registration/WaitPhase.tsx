import { AlertTriangle, Check } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { barMissing } from './needText';
import { countdown, pragueTime } from './format';
import { iconDot, WaitingPicksCard } from './WaitingPicksCard';
import type { useRegistrationView } from './useRegistrationView';

type View = ReturnType<typeof useRegistrationView>;

/** "9. 12." in Prague, like splitIsTime's date. */
function pragueDate(ms: number): string {
  const d = new Intl.DateTimeFormat('cs-CZ', {
    timeZone: 'Europe/Prague',
    day: 'numeric',
    month: 'numeric',
  }).formatToParts(new Date(ms));
  const get = (k: string) => d.find((x) => x.type === k)?.value ?? '';
  return `${get('day')}. ${get('month')}.`;
}

/**
 * Čekání (mockup P2a): picks are chosen, the opening is more than 15 minutes
 * away. The opening card is the biggest thing on screen and promises nothing:
 * reIS sends only while it is open on an unlocked phone, and a notification
 * can come late (Dominik's rule 1, 2026-12-10).
 */
export function WaitPhase({ view, at }: { view: View; at: number }) {
  const { t, language } = useTranslation();
  const { now, r } = view;
  const missing = view.missing;
  const semester = r.plan?.semester ?? null;
  return (
    <>
      <h1 className="px-1 text-2xl font-bold text-base-content">{t('registration.waitTitle')}</h1>
      <section
        data-testid="registration-opening-card"
        className="flex-shrink-0 rounded-2xl border-2 border-primary bg-base-100 px-4 py-5 text-center"
      >
        <div className="text-sm text-base-content/70">
          {t('registration.waitWhen', { date: pragueDate(at), countdown: countdown(at - now) })}
        </div>
        <div className="mt-1 text-6xl font-bold tabular-nums text-base-content">
          {pragueTime(at)}
        </div>
        <p className="mt-3 text-lg font-bold leading-snug text-base-content">
          {t('registration.waitMustOpen')}
        </p>
        <p className="mt-1 text-sm text-base-content/80">{t('registration.waitUnlocked')}</p>
        <p className="mt-1 text-sm text-base-content/80">{t('registration.waitNoNotif')}</p>
        <p className="mt-3 border-t border-base-content/10 pt-3 text-sm text-base-content/70">
          {t('registration.waitMissed')}
        </p>
        {r.clockFromPhone && (
          <p className="mt-2 text-xs text-base-content/70">{t('registration.phoneClock')}</p>
        )}
      </section>
      {/* "Vše vybráno" only on IS's own word for every group (Dominik 2026-12-10). */}
      {view.needs && (missing.length > 0 || view.needsKnown) && (
        <section
          data-testid="registration-wait-status"
          className="flex flex-shrink-0 items-center gap-3 rounded-2xl border border-base-300 bg-base-100 px-4 py-3"
        >
          {missing.length === 0 ? (
            <span className={`${iconDot} size-10 bg-success/15 text-success`}>
              <Check size={20} aria-hidden />
            </span>
          ) : (
            <span className={`${iconDot} size-10 bg-warning/15 text-warning`}>
              <AlertTriangle size={18} aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-base-content">
              {missing.length === 0
                ? t('registration.waitAllPicked')
                : barMissing(missing, t, language)}
            </div>
            <div className="text-sm text-base-content/70">
              {missing.length === 0
                ? semester
                  ? t('registration.waitAllPickedSub', {
                      semester,
                      credits: view.semesterCredits,
                    })
                  : t('registration.barCredits', { count: view.semesterCredits })
                : t('registration.waitMissingSub')}
            </div>
          </div>
        </section>
      )}
      <WaitingPicksCard at={at} now={now} />
    </>
  );
}
