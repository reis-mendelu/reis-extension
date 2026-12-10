import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { pluralSuffix } from '../../../utils/plural';
import { registrationUrl } from '../../../api/registration/registration';
import { Bar } from './BarShell';
import type { useRegistrationView } from './useRegistrationView';

type View = ReturnType<typeof useRegistrationView>;

/** Neodešlo se (P3d): how many wait, IS as the way out, and Zkusit znovu. */
export function UnsentBar({ view }: { view: View }) {
  const { t, language } = useTranslation();
  const retry = useAppStore((s) => s.retryRegistrationSend);
  const n = view.r.picks.length;
  return (
    <Bar
      lines={
        <>
          <div className="text-sm font-semibold text-base-content">
            {t(`registration.unsentBar${pluralSuffix(language, n)}`, { count: n })}
          </div>
          {view.r.studium && (
            <a
              href={registrationUrl(view.r.studium)}
              target="_blank"
              rel="noreferrer"
              className="link text-xs text-base-content/80"
            >
              {t('registration.finishInIsLink')}
            </a>
          )}
        </>
      }
    >
      <button
        type="button"
        data-testid="registration-retry"
        onClick={retry}
        className="btn btn-primary min-h-11 px-5"
      >
        {t('registration.retry')}
      </button>
    </Bar>
  );
}

/** V pořadí (P4a, P4b): anything added now goes at once (rule 11). */
export function QueueBar({ view }: { view: View }) {
  const { t } = useTranslation();
  const patch = useAppStore((s) => s.patchRegistration);
  return (
    <Bar
      lines={
        <>
          <div className="text-sm font-semibold text-base-content">
            {t('registration.queueBarTitle')}
          </div>
          <div className="text-xs text-base-content/70">{t('registration.queueBarSub')}</div>
        </>
      }
    >
      <button
        type="button"
        data-testid="registration-edit"
        onClick={() => patch({ choice: 'editing', choiceAt: view.now })}
        className="btn btn-outline min-h-11 px-5"
      >
        {t('registration.editChoice')}
      </button>
    </Bar>
  );
}
