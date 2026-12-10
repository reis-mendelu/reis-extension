import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { pluralSuffix } from '../../../utils/plural';
import { barMissing } from './needText';
import { pragueTime } from './format';
import type { useRegistrationView } from './useRegistrationView';
import { Bar } from './BarShell';
import { QueueBar, UnsentBar } from './PhaseBars';

type View = ReturnType<typeof useRegistrationView>;

/**
 * The bottom bar of Registrace, by phase. Čekání: until when the choice can
 * change, and Upravit výběr (P2a); the last 15 minutes have none (P2b). Výběr
 * (P1a): what is still missing with the button that opens it, and Hotovo while
 * picks wait for an opening (an outline while a requirement is missing: it
 * warns, never blocks, rule 5).
 */
export function RegistrationBar({ view }: { view: View }) {
  const { t, language } = useTranslation();
  const openAdd = useAppStore((s) => s.openRegistrationAdd);
  const patch = useAppStore((s) => s.patchRegistration);
  const { r, phase, nextPickAt } = view;

  if (phase.phase === 'queue') return <QueueBar view={view} />;
  if (phase.phase === 'send') return r.send.phase === 'unsent' ? <UnsentBar view={view} /> : null;
  if (phase.phase === 'wait') {
    if (phase.lastMinutes || nextPickAt === null) return null;
    return (
      <Bar
        lines={
          <>
            <div className="text-sm font-semibold text-base-content">
              {t('registration.changeUntil', { time: pragueTime(nextPickAt) })}
            </div>
            <div className="text-xs text-base-content/70">{t('registration.changeUntilSub')}</div>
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

  const missing = view.missing.length;
  const first = view.missing[0];
  // Hotovo while picks wait for an opening, and after it: it ends Upravit
  // výběr, and with something missing it warns, never blocks (rule 5).
  const canFinish =
    phase.phase === 'choose' &&
    (nextPickAt !== null || r.choice === 'editing' || (view.opened && view.arch.length > 0));
  const waiting = r.picks.filter((p) => !view.arch.some((a) => a.code === p.code)).length;
  const lines = !view.needs ? (
    // P1e: what goes out and when, since what IS requires is unknown.
    <>
      <div className="line-clamp-2 text-sm font-semibold text-base-content">
        {nextPickAt === null
          ? t(`registration.picksLeaveNow${pluralSuffix(language, waiting)}`, { count: waiting })
          : t(`registration.picksLeaveAt${pluralSuffix(language, waiting)}`, {
              count: waiting,
              time: pragueTime(nextPickAt),
            })}
      </div>
      <div className="text-xs text-base-content/70">
        {t('registration.inIsCount', { count: view.arch.length })}
      </div>
    </>
  ) : (
    <>
      <div className="line-clamp-2 text-sm font-semibold text-base-content">
        {missing > 0
          ? barMissing(view.missing, t, language)
          : view.needsKnown
            ? t('registration.barAllSet')
            : t('registration.inIsCount', { count: view.arch.length })}
      </div>
      <div className="text-xs text-base-content/70">
        {t('registration.barCredits', { count: view.semesterCredits })}
      </div>
    </>
  );
  return (
    <Bar lines={lines} stacked={!!first && canFinish}>
      {first && (
        <button
          type="button"
          data-testid="registration-add"
          onClick={() => openAdd(first.index)}
          className="btn btn-primary min-h-11 px-4"
        >
          {t('registration.barFill')}
        </button>
      )}
      {canFinish && (
        <button
          type="button"
          data-testid="registration-finish"
          onClick={() => patch({ choice: 'done', choiceAt: view.now })}
          className={`btn min-h-11 px-4 ${missing === 0 ? 'btn-primary' : 'btn-outline'}`}
        >
          {t('registration.done')}
        </button>
      )}
    </Bar>
  );
}
