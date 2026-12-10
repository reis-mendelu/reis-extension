import { Check, Loader2 } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { SEND } from '../../../services/registration/sendScheduler';
import { iconDot } from './WaitingPicksCard';
import { PhaseHeading, StateChip, card } from './PhaseParts';
import type { useRegistrationView } from './useRegistrationView';

type View = ReturnType<typeof useRegistrationView>;

/**
 * Odesíláme… (mockup P3a): how long of the 5 s has gone, and each subject of
 * the send: "v IS" as soon as IS takes it, a spinner until then.
 */
export function SendingPhase({ view }: { view: View }) {
  const { t } = useTranslation();
  const { r, banner } = view;
  const elapsed = banner.kind === 'sending' ? banner.elapsedMs : 0;
  const pct = Math.min(100, (elapsed / SEND.budgetMs) * 100);
  const done = new Set([...(r.send.done ?? []), ...view.arch.map((a) => a.code)]);
  const rows = r.send.codes.map((code) => ({
    code,
    name: r.picks.find((p) => p.code === code)?.name ?? code,
    in: done.has(code),
  }));
  return (
    <>
      <PhaseHeading
        title={t('registration.sendingTitle')}
        sub={r.send.attempt > 1 ? t('registration.sendingAgain') : t('registration.sendingFirst')}
      />
      <section data-testid="registration-sending" className={`${card} px-4 py-4`}>
        <div className="h-2.5 overflow-hidden rounded-full bg-base-content/10">
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-2 flex justify-between text-sm text-base-content/70">
          <span>{t('registration.sendingBudget')}</span>
          <span>
            {t('registration.sendingElapsed', {
              seconds: (elapsed / 1000).toLocaleString('cs-CZ', { maximumFractionDigits: 1 }),
            })}
          </span>
        </div>
      </section>
      <ul className={`${card} px-4 py-2`}>
        {rows.map((row) => (
          <li key={row.code} className="flex min-h-12 items-center gap-3">
            {row.in ? (
              <span className={`${iconDot} size-7 bg-success/15 text-success`}>
                <Check size={15} aria-hidden />
              </span>
            ) : (
              <Loader2 size={22} className="mx-0.5 animate-spin text-info" aria-hidden />
            )}
            <span className="min-w-0 flex-1 text-base-content">{row.name}</span>
            {row.in ? (
              <StateChip kind="inIs" />
            ) : (
              <span className="text-sm text-base-content/70">{t('registration.sendingRow')}</span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
