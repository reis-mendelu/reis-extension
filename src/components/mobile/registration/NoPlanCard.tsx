import { AlertTriangle, Check, Clock } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { studyPlanUrl } from '../../../api/registration/registration';
import type { ArchRow } from '../../../api/registration/types';
import { iconDot } from './WaitingPicksCard';

const NONE: never[] = [];

/**
 * P1e: IS's plan could not be read. Say so, offer Zkusit znovu and the plan in
 * IS, and never stand in the way of a pick: the search and the picks stay.
 */
export function NoPlanCard() {
  const { t } = useTranslation();
  const retry = useAppStore((s) => s.loadRegistrationPlan);
  const studium = useAppStore((s) => s.registration.studium);
  return (
    <section
      data-testid="registration-no-plan"
      className="flex flex-shrink-0 gap-3 rounded-2xl border-2 border-warning/70 bg-base-100 px-4 py-3"
    >
      <span className={`${iconDot} size-10 bg-warning/20 text-base-content`} aria-hidden>
        <AlertTriangle size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold text-base-content">{t('registration.noPlanTitle')}</h2>
        <p className="mt-0.5 text-sm text-base-content/80">{t('registration.noPlanBody')}</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void retry()}
            className="btn btn-outline btn-sm min-h-11 px-4"
          >
            {t('registration.retry')}
          </button>
          {studium && (
            <a
              href={studyPlanUrl(studium)}
              target="_blank"
              rel="noreferrer"
              className="link inline-flex min-h-11 items-center text-sm font-medium text-base-content"
            >
              {t('registration.planInIs')}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * "Tvůj výběr": what IS has and what waits (P1e), each with Odebrat: a waiting
 * pick at once, a subject in IS through the removal confirm whenever IS gives
 * its row a remove box (a povinný one too), else IS's refusal in words.
 */
export function YourPicks({ onRemoveArch }: { onRemoveArch: (row: ArchRow) => void }) {
  const { t } = useTranslation();
  const picks = useAppStore((s) => s.registration.picks);
  const arch = useAppStore((s) => s.registration.page?.arch ?? NONE);
  const remove = useAppStore((s) => s.removeRegistrationPick);
  const archCodes = new Set(arch.map((a) => a.code));
  const waiting = picks.filter((p) => !archCodes.has(p.code));
  const count = arch.length + waiting.length;
  if (count === 0) return null;
  const removeBtn = 'btn btn-ghost btn-sm min-h-11 flex-shrink-0 px-3 text-base-content';
  return (
    <section
      data-testid="registration-your-picks"
      className="flex-shrink-0 rounded-2xl border border-base-300 bg-base-100 px-4 py-3"
    >
      <h2 className="mb-1 flex justify-between text-xs font-semibold uppercase tracking-wide text-base-content/70">
        <span>{t('registration.yourPicks')}</span>
        <span>{count}</span>
      </h2>
      {arch.map((a) => (
        <div key={a.code} className="flex min-h-11 items-center gap-2.5">
          <span className={`${iconDot} size-6 bg-success/15 text-success`} aria-hidden>
            <Check size={14} strokeWidth={3} />
          </span>
          <span className="min-w-0 flex-1 text-base-content">{a.name}</span>
          {a.rowId ? (
            <button type="button" onClick={() => onRemoveArch(a)} className={removeBtn}>
              {t('registration.remove')}
            </button>
          ) : (
            <span className="flex-shrink-0 text-xs text-base-content/70">
              {t('registration.cannotRemove')}
            </span>
          )}
        </div>
      ))}
      {waiting.map((p) => (
        <div key={p.code} className="flex min-h-11 items-center gap-2.5">
          <span className={`${iconDot} size-6 bg-info/15 text-info`} aria-hidden>
            <Clock size={14} />
          </span>
          <span className="min-w-0 flex-1 text-base-content">{p.name}</span>
          <button type="button" onClick={() => remove(p.code)} className={removeBtn}>
            {t('registration.remove')}
          </button>
        </div>
      ))}
    </section>
  );
}
