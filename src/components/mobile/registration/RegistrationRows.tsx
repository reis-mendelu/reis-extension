import { Lock } from 'lucide-react';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { registrationUrl } from '../../../api/registration/registration';
import type { ArchRow } from '../../../api/registration/types';
import { ArchExemptionNote, ExemptionChip } from './ArchExemptionNote';
import { exemptionChip, withSent } from './exemptionChip';
import { usePrereqInProgress } from './usePrereqInProgress';

const card = 'overflow-hidden rounded-2xl border border-base-300 bg-base-100';
const rowCls = (i: number) =>
  `flex min-h-14 items-center gap-3 px-4 py-2.5 ${i > 0 ? 'border-t border-base-content/10' : ''}`;
const removeBtn = 'btn btn-ghost btn-sm min-h-11 px-2 text-sm font-medium text-base-content/80';

function Title({ children, extra }: { children: string; extra?: string }) {
  return (
    <h2 className="mb-1.5 flex items-baseline gap-2 px-1 text-sm font-semibold text-base-content/70">
      {children}
      {extra && <span className="font-normal">{extra}</span>}
    </h2>
  );
}

export function WaitingList() {
  const { t } = useTranslation();
  const picks = useAppStore((s) => s.registration.picks);
  const send = useAppStore((s) => s.registration.send);
  const remove = useAppStore((s) => s.removeRegistrationPick);
  const credits = picks.reduce((n, p) => n + p.credits, 0);
  return (
    <section data-testid="registration-waiting" className="flex-shrink-0">
      <Title
        extra={
          picks.length
            ? t('registration.countCredits', { count: picks.length, credits })
            : undefined
        }
      >
        {t('registration.waitingTitle')}
      </Title>
      <div className={card}>
        {picks.length === 0 && (
          <div className="px-4 py-3 text-sm text-base-content/70">
            {t('registration.waitingEmpty')}
          </div>
        )}
        {picks.map((p, i) => {
          const sending = send.phase === 'sending' && send.codes.includes(p.code);
          return (
            <div key={p.code} className={rowCls(i)}>
              <div className="min-w-0 flex-1">
                <div className="line-clamp-2 font-medium text-base-content">{p.name}</div>
                <div className="text-xs text-base-content/70">
                  {p.code} · {p.faculty ? `${p.faculty} · ` : ''}
                  {t('registration.credits', { count: p.credits })}
                </div>
              </div>
              {sending ? (
                <span className="text-xs font-medium text-base-content/80">
                  {t('registration.sendingTag')}
                </span>
              ) : (
                <button type="button" className={removeBtn} onClick={() => remove(p.code)}>
                  {t('registration.remove')}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function RefusedList() {
  const { t } = useTranslation();
  const refused = useAppStore((s) => s.registration.refused);
  const studium = useAppStore((s) => s.registration.studium);
  const dismiss = useAppStore((s) => s.dismissRegistrationRefused);
  if (refused.length === 0) return null;
  return (
    <section data-testid="registration-refused" className="flex-shrink-0">
      <Title>{t('registration.refusedTitle')}</Title>
      <div className={`${card} border-error/40`}>
        {refused.map((r, i) => (
          <div key={r.code} className={`${rowCls(i)} flex-wrap`}>
            <div className="min-w-0 flex-1">
              <div className="line-clamp-2 font-medium text-base-content">{r.name}</div>
              <div className="text-xs text-base-content/70">{r.code}</div>
            </div>
            <button type="button" className={removeBtn} onClick={() => dismiss(r.code)}>
              {t('registration.dismiss')}
            </button>
            <div className="w-full text-sm text-base-content/80">
              {t('registration.isReason', { reason: r.reason })}
            </div>
            {studium && (
              <a
                href={registrationUrl(studium)}
                target="_blank"
                rel="noreferrer"
                className="link text-sm font-medium text-base-content"
              >
                {t('registration.finishInIs')}
              </a>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

export function RegisteredList({ onRemove }: { onRemove: (row: ArchRow) => void }) {
  const { t } = useTranslation();
  const arch = useAppStore((s) => s.registration.page?.arch ?? []);
  const removing = useAppStore((s) => s.registration.removing);
  const sent = useAppStore((s) => s.registration.exemptionSent);
  const prereqOf = usePrereqInProgress();
  const credits = arch.reduce((n, a) => n + a.credits, 0);
  return (
    <section data-testid="registration-registered" className="flex-shrink-0">
      <Title
        extra={
          arch.length ? t('registration.countCredits', { count: arch.length, credits }) : undefined
        }
      >
        {t('registration.registeredTitle')}
      </Title>
      <div className={card}>
        {arch.length === 0 && (
          <div className="px-4 py-3 text-sm text-base-content/70">
            {t('registration.registeredEmpty')}
          </div>
        )}
        {arch.map((row, i) => {
          const a = withSent(row, sent);
          const over = a.limit !== null && a.rank !== null && a.rank > a.limit;
          // IS's red row and the žádost (10a, 10c). A sent one waits on the garant, and a
          // prerequisite the student is taking now is normal: neither is red.
          const prereq = prereqOf(a);
          const red = a.met === false && a.exemption?.kind !== 'waiting' && !a.pending && !prereq;
          const chip = exemptionChip(a) !== null;
          // Approved: the chip says it is in, a place past the limit would contradict it.
          const rank = a.exemption?.kind === 'approved' ? null : a.rank;
          return (
            <div
              key={a.code}
              data-testid="registration-arch-row"
              className={`${rowCls(i)} flex-wrap ${red ? 'bg-error/10' : ''}`}
            >
              <div className="min-w-0 flex-1">
                <div className="line-clamp-2 font-medium text-base-content">{a.name}</div>
                <div className="text-xs text-base-content/70">
                  {a.code} · {a.faculty} · {t('registration.credits', { count: a.credits })}
                </div>
                {(a.rank !== null || a.required || chip) && (
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs text-base-content/70">
                    {chip && <ExemptionChip row={a} />}
                    {rank !== null && (
                      <span className="font-semibold text-base-content">
                        {chip && '· '}
                        {t('registration.rank', { rank })}
                      </span>
                    )}
                    {(rank !== null || chip) && a.limit !== null && (
                      <span>· {t('registration.limit', { limit: a.limit })}</span>
                    )}
                    {a.required && (
                      <span className="inline-flex items-center gap-1">
                        {a.rank !== null && '· '}
                        <Lock size={11} aria-hidden /> {t('registration.compulsory')}
                      </span>
                    )}
                  </div>
                )}
              </div>
              {a.rowId && (
                <button
                  type="button"
                  className={removeBtn}
                  disabled={removing === a.rowId}
                  onClick={() => onRemove(a)}
                >
                  {t('registration.remove')}
                </button>
              )}
              {a.met === false || a.exemption ? (
                <ArchExemptionNote row={a} prereq={prereq} />
              ) : (
                over &&
                a.limit !== null && (
                  <div className="w-full rounded-lg bg-warning/15 px-2 py-1 text-xs text-base-content">
                    {t('registration.overLimit', { limit: a.limit })}
                  </div>
                )
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
