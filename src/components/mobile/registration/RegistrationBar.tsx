import type { ReactNode } from 'react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { pluralSuffix } from '../../../utils/plural';
import { barMissing } from './needText';
import { pragueTime } from './format';
import type { useRegistrationView } from './useRegistrationView';

type View = ReturnType<typeof useRegistrationView>;

function Bar({
  lines,
  children,
  stacked,
}: {
  lines: ReactNode;
  children: ReactNode;
  /** Two buttons: the text above them, so neither squeezes it into four lines. */
  stacked?: boolean;
}) {
  return (
    <div className="border-t border-base-content/10 bg-base-100 px-4 pb-[calc(0.75rem_+_var(--safe-bottom,0px))] pt-3">
      <div
        className={`mx-auto flex max-w-2xl gap-2 ${stacked ? 'flex-col md:flex-row md:items-center' : 'items-center'}`}
      >
        <div className="min-w-0 flex-1">{lines}</div>
        {stacked ? (
          <div className="flex gap-2 [&>*]:whitespace-nowrap [&>*:first-child]:flex-[3] [&>*:last-child]:flex-[2] md:[&>*]:flex-none">
            {children}
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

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
  const canFinish = phase.phase === 'choose' && nextPickAt !== null;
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
        {missing > 0 ? barMissing(view.missing, t, language) : t('registration.barAllSet')}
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
          {t(first.unit === 'zamerani' ? 'registration.barPickZamerani' : 'registration.barFill')}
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
