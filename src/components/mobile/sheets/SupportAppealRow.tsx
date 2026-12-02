import { Heart } from 'lucide-react';
import { useAppStore } from '../../../store/useAppStore';
import { useTranslation } from '../../../hooks/useTranslation';
import { answerSupportRow } from '../../../mobile/supportAppeal';
import { visibleSupportRow } from '../../../utils/supportRowVisible';

/**
 * Podpořit reIS in the phone's Novinky (step 2, spec
 * docs/superpowers/specs/2026-12-01-podporit-reis-design.md): the launch row,
 * the appeal (Výzva) or the expiry notice (Konec odznaku), one at a time. When
 * each shows is utils/supportAppeal; the log is mobile/supportAppeal.
 *
 * One line and a button, the card and type of AppUpdateRow. The button opens
 * the support sheet; it and "Teď ne" both answer the row, so it goes and the
 * next ask waits its turn. A Novinky row only: never a pop-up (the critical
 * update is the one message outside Novinky) and never a system notification.
 */
export function SupportAppealRow() {
  const { t } = useTranslation();
  const row = useAppStore(visibleSupportRow);
  const pushSheet = useAppStore((s) => s.pushSheet);
  if (!row) return null;
  const expiry = row.kind === 'expiry';
  const open = () => {
    pushSheet({ kind: 'support' });
    void answerSupportRow();
  };
  return (
    <div
      data-testid="support-row"
      className="flex items-start gap-2.5 rounded-2xl border border-base-300 bg-base-100 px-3.5 py-2.5"
    >
      <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-error/10 text-[var(--tone-error)]">
        <Heart size={16} strokeWidth={2.5} aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="pt-1 text-md font-bold leading-snug text-base-content">
          {t(`mobile.support.row.${row.kind}`)}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={open} className="btn btn-primary btn-sm">
            {t(expiry ? 'mobile.support.row.renew' : 'mobile.support.row.support')}
          </button>
          <button
            type="button"
            onClick={() => void answerSupportRow()}
            className="btn btn-ghost btn-sm text-base-content/70"
          >
            {t('mobile.support.row.later')}
          </button>
        </div>
      </div>
    </div>
  );
}
