import { useId, useState } from 'react';
import { Sheet } from '../primitives/Sheet';
import { SheetHeader } from '../primitives/SheetHeader';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { registrationUrl } from '../../../api/registration/registration';

/**
 * The žádost o výjimku (mockup 10b): who gets it, one box for why, Zrušit and
 * Odeslat žádost. The form is IS's own, read when the sheet opened (decision 2).
 */
export function ExemptionSheet() {
  const { t } = useTranslation();
  const draft = useAppStore((s) => s.registration.exemption);
  const studium = useAppStore((s) => s.registration.studium);
  const send = useAppStore((s) => s.sendExemptionRequest);
  const close = useAppStore((s) => s.closeExemption);
  const [reason, setReason] = useState('');
  const fieldId = useId();
  if (!draft) return null;

  const { phase } = draft;
  const sending = phase === 'sending';
  const hasForm = draft.form !== null;
  const note =
    phase === 'loading'
      ? t('registration.exemption.loading')
      : phase === 'failed'
        ? t('registration.exemption.failed')
        : phase === 'notConfirmed'
          ? draft.message
            ? t('registration.exemption.notConfirmed', { message: draft.message })
            : t('registration.exemption.notConfirmedNoMessage')
          : null;

  return (
    <Sheet size="content" onClose={close} elevated>
      <SheetHeader
        title={t('registration.exemption.sheetTitle', { name: draft.name })}
        onClose={close}
      />
      <div data-testid="registration-exemption" className="flex flex-col gap-3 px-4 pb-5">
        <p className="text-sm text-base-content/80">
          {draft.garant
            ? t('registration.exemption.bodyGarant', { garant: draft.garant })
            : t('registration.exemption.body')}
        </p>
        {phase === 'unavailable' ? (
          <>
            <p className="text-sm font-medium text-base-content">
              {t('registration.exemption.unavailable')}
            </p>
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
          </>
        ) : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={fieldId} className="text-sm font-semibold text-base-content">
              {t('registration.exemption.reasonLabel')}
            </label>
            <textarea
              id={fieldId}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              placeholder={t('registration.exemption.reasonPlaceholder')}
              disabled={sending}
              className="textarea textarea-bordered w-full text-base"
            />
          </div>
        )}
        {note && <p className="text-sm font-medium text-base-content">{note}</p>}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={close}
            className="min-h-11 flex-1 rounded-xl border border-base-300 text-base font-semibold text-base-content/80"
          >
            {t('registration.exemption.cancel')}
          </button>
          {phase !== 'unavailable' && (
            <button
              type="button"
              onClick={() => void send(reason)}
              disabled={!hasForm || sending || reason.trim() === ''}
              className="btn btn-primary min-h-11 flex-1 rounded-xl text-base disabled:opacity-50"
            >
              {t(sending ? 'registration.exemption.sending' : 'registration.exemption.send')}
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
