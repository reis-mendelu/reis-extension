import { useId } from 'react';
import { useEscapeLayer } from '../../../hooks/ui/useEscapeLayer';
import { Sheet } from '../primitives/Sheet';
import { SheetHeader } from '../primitives/SheetHeader';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { registrationUrl } from '../../../api/registration/registration';
import type { ExemptionDraft } from '../../../store/slices/registration/registrationTypes';

/**
 * The žádost o výjimku (mockup 10b): who gets it, a message already written,
 * Zrušit and Odeslat žádost. The form is IS's own, read when the sheet opened
 * (decision 2). One sheet per subject: the message never carries over.
 */
export function ExemptionSheet() {
  const draft = useAppStore((s) => s.registration.exemption);
  return draft ? <ExemptionSheetBody key={draft.id} draft={draft} /> : null;
}

function ExemptionSheetBody({ draft }: { draft: ExemptionDraft }) {
  const { t } = useTranslation();
  const studium = useAppStore((s) => s.registration.studium);
  const send = useAppStore((s) => s.sendExemptionRequest);
  const close = useAppStore((s) => s.closeExemption);
  const setMessage = useAppStore((s) => s.setExemptionText);
  // Garants usually just raise the limit: a plain request the student can send as is.
  const message = draft.text ?? t('registration.exemption.prefill', { name: draft.name });
  const fieldId = useId();

  const { phase } = draft;
  const sending = phase === 'sending';
  // No form, or a send whose fate IS did not say: nothing more to send from here.
  const closed = phase === 'unavailable' || phase === 'unknown';
  // Never closed mid-send: a second žádost would e-mail the garant twice.
  const dismiss = () => {
    if (!sending) close();
  };
  // Escape closes this sheet only, not Registrace under it (and not mid-send).
  useEscapeLayer(true, dismiss);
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
    <Sheet size="content" onClose={dismiss} elevated>
      <SheetHeader
        title={t('registration.exemption.sheetTitle', { name: draft.name })}
        onClose={dismiss}
      />
      <div data-testid="registration-exemption" className="flex flex-col gap-3 px-4 pb-5">
        <p className="text-sm text-base-content/80">
          {draft.garant
            ? t('registration.exemption.bodyGarant', { garant: draft.garant })
            : t('registration.exemption.body')}
        </p>
        {closed ? (
          <>
            <p className="text-sm font-medium text-base-content">
              {t(`registration.exemption.${phase === 'unknown' ? 'unknown' : 'unavailable'}`)}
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
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              disabled={sending}
              className="textarea textarea-bordered w-full text-base"
            />
          </div>
        )}
        <p role="status" className="text-sm font-medium text-base-content empty:hidden">
          {note}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={dismiss}
            disabled={sending}
            className="min-h-11 flex-1 rounded-xl border border-base-300 text-base font-semibold text-base-content/80 disabled:opacity-50"
          >
            {t('registration.exemption.cancel')}
          </button>
          {!closed && (
            <button
              type="button"
              onClick={() => void send(message)}
              disabled={draft.form === null || sending || message.trim() === ''}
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
