import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { recoverSession } from '../../../mobile/sessionRecovery';
import { pragueTime } from './format';

/** The IS login expired while picks wait: nothing goes out until sign-in. */
export function SignedOutBanner({ at }: { at: number | null }) {
  const { t } = useTranslation();
  const reload = useAppStore((s) => s.loadRegistration);
  const signIn = async () => {
    if (await recoverSession()) await reload({ force: true });
  };
  return (
    <div
      data-testid="registration-banner"
      className="flex-shrink-0 rounded-2xl border border-error/40 bg-error/10 px-4 py-3"
    >
      <div className="font-semibold text-base-content">
        {at !== null
          ? t('registration.signedOutTitle', { time: pragueTime(at) })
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
