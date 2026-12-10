import type { ReactNode } from 'react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { barMissing } from './needText';
import { pragueTime } from './format';
import type { useRegistrationView } from './useRegistrationView';

type View = ReturnType<typeof useRegistrationView>;

function Bar({ lines, children }: { lines: ReactNode; children: ReactNode }) {
  return (
    <div className="border-t border-base-content/10 bg-base-100 px-4 pb-[calc(0.75rem_+_var(--safe-bottom,0px))] pt-3">
      <div className="mx-auto flex max-w-2xl items-center gap-2">
        <div className="min-w-0 flex-1">{lines}</div>
        {children}
      </div>
    </div>
  );
}

/**
 * The bottom bar of Registrace, by phase. Čekání: until when the choice can
 * change, and Upravit výběr (P2a); the last 15 minutes have none (P2b). Elsewhere:
 * what is still missing, Přidat, and Hotovo while picks wait for an opening
 * (an outline while a requirement is missing: it warns, never blocks, rule 5).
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
  const canFinish = phase.phase === 'choose' && nextPickAt !== null;
  return (
    <Bar
      lines={
        <>
          <div className="line-clamp-2 text-sm font-semibold text-base-content">
            {!view.needs
              ? t(r.planLoading ? 'registration.needsLoading' : 'registration.needsFailed')
              : missing > 0
                ? barMissing(view.missing, t, language)
                : t('registration.barAllSet')}
          </div>
          <div className="text-xs text-base-content/70">
            {t('registration.barCredits', { count: view.semesterCredits })}
          </div>
        </>
      }
    >
      <button
        type="button"
        data-testid="registration-add"
        onClick={openAdd}
        className={`btn min-h-11 px-4 ${canFinish && missing === 0 ? 'btn-outline' : 'btn-primary'}`}
      >
        {t(canFinish ? 'registration.add' : 'registration.addSubjects')}
      </button>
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
