import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { registrationUrl } from '../../../api/registration/registration';
import type { BannerState } from './chooseBanner';
import { LAST_MINUTES_MS } from '../../../services/registration/registrationPhase';
import { countdown, pragueTime, splitIsTime } from './format';
import { recoverSession } from '../../../mobile/sessionRecovery';

interface Props {
  banner: BannerState;
  now: number;
  studium: string | null;
  /** The wake lock is actually held (not just offered by the WebView). */
  screenHeld: boolean;
}

/** The status on top of Registrace (mockup 1b–1d, 3a–3d). */
export function RegistrationBanner({ banner, now, studium, screenHeld }: Props) {
  const { t } = useTranslation();
  const retry = useAppStore((s) => s.retryRegistrationSend);
  const added = useAppStore((s) => s.registration.added);
  const reload = useAppStore((s) => s.loadRegistration);
  const box = 'flex-shrink-0 rounded-2xl border px-4 py-3';

  if (banner.kind === 'loading') {
    return <div className={`${box} h-20 animate-pulse border-base-300 bg-base-200`} />;
  }
  if (banner.kind === 'sending') {
    const pct = Math.min(100, (banner.elapsedMs / 5000) * 100);
    return (
      <div data-testid="registration-banner" className={`${box} border-primary/30 bg-primary/10`}>
        <div className="font-semibold text-base-content">
          {t('registration.sending', { attempt: banner.attempt })}
        </div>
        <div className="mt-0.5 text-sm text-base-content/70">{t('registration.sendingHint')}</div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-base-content/10">
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
      </div>
    );
  }
  if (banner.kind === 'signedOut') {
    const signIn = async () => {
      if (await recoverSession()) await reload({ force: true });
    };
    return (
      <div data-testid="registration-banner" className={`${box} border-error/40 bg-error/10`}>
        <div className="font-semibold text-base-content">
          {banner.at !== null
            ? t('registration.signedOutTitle', { time: pragueTime(banner.at) })
            : t('registration.signedOutTitleNoTime')}
        </div>
        <div className="mt-0.5 text-sm text-base-content/70">{t('registration.signedOutBody')}</div>
        <button
          type="button"
          onClick={() => void signIn()}
          className="btn btn-primary btn-sm mt-3 min-h-11 w-full"
        >
          {t('registration.signIn')}
        </button>
      </div>
    );
  }
  if (banner.kind === 'unsent') {
    return (
      <div data-testid="registration-banner" className={`${box} border-warning/40 bg-warning/10`}>
        <div className="font-semibold text-base-content">{t('registration.unsentTitle')}</div>
        <div className="mt-0.5 text-sm text-base-content/70">{t('registration.unsentBody')}</div>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={retry} className="btn btn-primary btn-sm min-h-11 flex-1">
            {t('registration.retry')}
          </button>
          {studium && (
            <a
              href={registrationUrl(studium)}
              target="_blank"
              rel="noreferrer"
              className="btn btn-outline btn-sm min-h-11 flex-1"
            >
              {t('registration.finishInIs')}
            </a>
          )}
        </div>
      </div>
    );
  }
  if (banner.kind === 'refused') {
    return (
      <div data-testid="registration-banner" className={`${box} border-base-300 bg-base-100`}>
        <div className="font-semibold text-base-content">
          {t('registration.refusedBanner', { names: banner.names.join(', ') })}
        </div>
        <div className="mt-0.5 text-sm text-base-content/70">{t('registration.refusedHint')}</div>
        {added.length > 0 && (
          <div className="mt-1 text-sm text-base-content/80">
            {t('registration.addedLine', { names: added.join(', ') })}
          </div>
        )}
      </div>
    );
  }
  if (banner.kind === 'added') {
    return (
      <div data-testid="registration-banner" className={`${box} border-success/40 bg-success/10`}>
        <div className="font-semibold text-base-content">
          {t('registration.addedLine', { names: banner.names.join(', ') })}
        </div>
        <div className="mt-0.5 text-sm text-base-content/70">{t('registration.addedHint')}</div>
      </div>
    );
  }
  if (banner.kind === 'open') {
    return (
      <div data-testid="registration-banner" className={`${box} border-success/40 bg-success/10`}>
        <div className="font-semibold text-base-content">{t('registration.openNow')}</div>
        <div className="mt-0.5 text-sm text-base-content/70">{t('registration.openNowHint')}</div>
      </div>
    );
  }
  const { date, time } = splitIsTime(banner.window.start);
  const left = banner.at - now;
  const last = left <= LAST_MINUTES_MS;
  return (
    <div data-testid="registration-banner" className={`${box} border-primary/30 bg-primary/10`}>
      {banner.hasPicks ? (
        <>
          <div className="font-semibold text-base-content">
            {last
              ? t('registration.lastMinutes', { countdown: countdown(left) })
              : t('registration.sendsAt', { date, time })}
          </div>
          <div className="mt-0.5 text-sm text-base-content/70">
            {last
              ? screenHeld
                ? t('registration.screenOn')
                : t('registration.screenOnManual')
              : t('registration.sendsIn', { countdown: countdown(left), time })}
          </div>
          {banner.phoneClock && (
            <div className="mt-1 text-xs text-base-content/70">{t('registration.phoneClock')}</div>
          )}
        </>
      ) : (
        <>
          <div className="font-semibold text-base-content">
            {t('registration.opensAt', {
              faculty: banner.window.faculty ?? banner.window.workplace,
              date,
              time,
            })}
          </div>
          <div className="mt-0.5 text-sm text-base-content/70">
            {t('registration.opensHint', { time })}
          </div>
        </>
      )}
    </div>
  );
}
