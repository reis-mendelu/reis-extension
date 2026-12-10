import type { ReactNode } from 'react';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useAppStore } from '../../../../store/useAppStore';
import type { CsaSport } from '../../../../data/csaSports';
import { sportCost } from '../../../../services/registration/sportRules';
import { SportRow } from './SportRow';
import type { SportView } from './useSportView';

function Note({
  children,
  action,
  tone = 'muted',
}: {
  children: ReactNode;
  action?: ReactNode;
  tone?: 'muted' | 'warn';
}) {
  return (
    <div
      className={`flex items-center gap-2 border-t border-base-content/10 py-1.5 pl-4 pr-2 text-xs leading-snug ${
        tone === 'warn' ? 'bg-warning/10 text-base-content' : 'text-base-content/80'
      }`}
    >
      <span className="min-w-0 flex-1 py-1">{children}</span>
      {action}
    </div>
  );
}

const linkBtn =
  'btn btn-ghost btn-sm min-h-11 flex-shrink-0 px-2 text-xs font-semibold text-base-content underline';

/** What a picked sport brings: its credit (with "Bez kreditu"), a fee, Posilovna's rule. */
function SportNotes({ sport, view }: { sport: CsaSport; view: SportView }) {
  const { t } = useTranslation();
  const optOut = useAppStore((s) => s.setSportCreditOptOut);
  const cost = sportCost(sport.code, view.sem);
  return (
    <>
      {sport.code === view.plan.carrier && view.plan.present === 'pick' && view.plan.credit && (
        <Note
          action={
            !view.sending(view.plan.credit) && (
              <button type="button" onClick={() => void optOut(true)} className={linkBtn}>
                {t('registrationSport.withoutCredit')}
              </button>
            )
          }
        >
          {t('registrationSport.creditNote', {
            credit: t(`registrationSport.creditName.${view.plan.credit}`),
          })}
          {view.plan.credit === 'KRED2' && ` ${t('registrationSport.creditLast')}`}
        </Note>
      )}
      {(view.declined ?? view.missing) && sport.code === view.firstCarryingPick && (
        <Note
          tone="warn"
          action={
            // While the sport is being sent the credit waits for IS's answer.
            !view.sending(sport.code) && (
              <button type="button" onClick={() => void optOut(false)} className={linkBtn}>
                {t('registrationSport.addCredit')}
              </button>
            )
          }
        >
          {t('registrationSport.warnBody', { name: sport.name })}
        </Note>
      )}
      {cost.kind === 'paid' && (
        <Note tone="warn">{t('registrationSport.paidNote', { ordinal: cost.ordinal })}</Note>
      )}
      {cost.kind === 'gym' && <Note tone="warn">{t('registrationSport.gymNote')}</Note>}
    </>
  );
}

/** "Ve výběru": the sports picked this semester, then the ones IS already has. */
export function SportPickedList({ view }: { view: SportView }) {
  const { t } = useTranslation();
  if (view.mine.length === 0) return null;
  return (
    <section data-testid="sport-picked" className="flex-shrink-0">
      <h2 className="mb-1.5 px-1 text-xs font-semibold uppercase tracking-wide text-base-content/70">
        {t('registrationSport.picked')}
      </h2>
      <div className="overflow-hidden rounded-2xl border border-primary/40 bg-base-100">
        {view.mine.map((s, i) => (
          <div key={s.code} className={i > 0 ? 'border-t border-base-content/10' : ''}>
            <SportRow sport={s} view={view} first />
            {!view.inArch(s.code) && <SportNotes sport={s} view={view} />}
          </div>
        ))}
      </div>
    </section>
  );
}
