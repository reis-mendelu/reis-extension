import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '../../hooks/useTranslation';
import { useAppStore } from '../../store/useAppStore';
import { submitSuggestion } from '../../api/suggestions';
import { requestDataConsent } from '../../utils/firefoxDataConsent';
import { logError } from '../../utils/reportError';
import { feedbackErrorKey } from '../Feedback/feedbackErrorKey';
import { PageConsentSummary } from './PageConsentSummary';
import { useDialogFocus } from '../mobile/useDialogFocus';
import type { SendPageState } from './useSendPage';
import type { IsPageId } from '../../types/messages/base';
import { trackFeatureSignal } from '../../api/featureUsage';

interface Props {
  page: IsPageId;
  state: SendPageState;
  onRetry: () => void;
  onClose: () => void;
}

/**
 * Consent for sending one IS page (UIS spec §5.4). Nothing is preselected and
 * nothing leaves until Odeslat (CLAUDE.md: Planet49): the page was fetched and
 * cleaned on the device, and the student can read it before deciding.
 */
export function SendPageDialog({ page, state, onRetry, onClose }: Props) {
  const { t } = useTranslation();
  const isPhone = useAppStore((s) => s.isTouch && s.isNarrow);
  const [sending, setSending] = useState(false);
  const pageName = t(`sendPage.pages.${page}`);
  // Nothing closes it mid-send: Escape, the backdrop, ✕ and Zrušit alike.
  const close = () => {
    if (!sending) onClose();
  };
  const ready = state.status === 'ready';
  const firstRef = useRef<HTMLButtonElement>(null);
  const lastRef = useRef<HTMLButtonElement>(null);
  // Focus moves in, Tab stays in, Escape closes this layer and not the drawer
  // underneath (useEscapeLayer), and focus goes back where it was.
  useDialogFocus(true, close, firstRef, lastRef);

  const send = async () => {
    if (state.status !== 'ready' || sending) return;
    // Firefox: before any await, while the click is still being handled.
    const consent = requestDataConsent(['personalCommunications', 'websiteContent']);
    setSending(true);
    try {
      if (!(await consent)) {
        toast.error(t('feedback.consentDeclined'));
        return;
      }
      // The title and body are reIS's own words, never IS text: the student
      // typed nothing here, and the report table requires both.
      const result = await submitSuggestion(
        {
          type: 'bug',
          title: t('sendPage.consent.reportTitle', { page: pageName }),
          body: t('sendPage.consent.reportBody'),
        },
        { page: { name: page, gzipBase64: state.prepared.gzipBase64 } }
      );
      if (!result.ok) {
        toast.error(t(feedbackErrorKey(result.error)));
        return;
      }
      if (result.pageDropped) toast.warning(t('sendPage.consent.pageDropped'));
      else {
        toast.success(t('sendPage.consent.sent'));
        // A page that arrived, from this sheet; per install, with the school.
        void trackFeatureSignal('page_sent');
      }
      onClose();
    } catch (err) {
      logError('SendPageDialog.send', err);
      toast.error(t(feedbackErrorKey(undefined)));
    } finally {
      setSending(false);
    }
  };

  // Portalled: the card that opens it centres its text and may sit inside a
  // transformed or clipped ancestor, neither of which a dialog should inherit.
  return createPortal(
    <div
      className={`fixed inset-0 z-[60] flex justify-center text-left ${
        isPhone ? 'items-end' : 'items-center px-4'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-page-title"
      data-testid="send-page-dialog"
    >
      <div className="absolute inset-0 bg-black/60" onClick={close} />
      <div
        className={`relative z-10 w-full overflow-y-auto border-base-300 bg-base-100 shadow-2xl ${
          isPhone
            ? 'max-h-[85dvh] rounded-t-[20px] border-t pb-[env(safe-area-inset-bottom)]'
            : 'max-h-[90dvh] max-w-lg rounded-2xl border'
        }`}
      >
        <div className="flex items-center justify-between border-b border-base-300/50 px-5 py-4">
          <h3 id="send-page-title" className="text-lg font-semibold text-base-content">
            {t('sendPage.consent.title', { page: pageName })}
          </h3>
          <button
            ref={firstRef}
            type="button"
            onClick={close}
            aria-disabled={sending}
            aria-label={t('sendPage.consent.cancel')}
            className="btn btn-circle btn-ghost btn-sm text-base-content/75"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4 p-5">
          {(state.status === 'preparing' || state.status === 'idle') && (
            <p className="flex items-center gap-2 text-sm text-base-content/80">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {t('sendPage.consent.preparing')}
            </p>
          )}
          {state.status === 'failed' && (
            <div role="alert" className="space-y-3">
              <p className="text-sm text-base-content">{t(`sendPage.errors.${state.reason}`)}</p>
              {state.reason === 'failed' && (
                <button type="button" className="btn btn-sm" onClick={onRetry}>
                  {t('mobile.loadFailed.retry')}
                </button>
              )}
            </div>
          )}
          {state.status === 'ready' && <PageConsentSummary prepared={state.prepared} />}
          <div className="flex justify-end gap-2">
            <button
              ref={ready ? undefined : lastRef}
              type="button"
              className="btn btn-ghost aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
              onClick={close}
              aria-disabled={sending}
            >
              {t('sendPage.consent.cancel')}
            </button>
            <button
              ref={ready ? lastRef : undefined}
              type="button"
              className="btn btn-primary aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
              onClick={() => void send()}
              disabled={!ready}
              aria-disabled={sending}
            >
              {sending ? t('sendPage.consent.sending') : t('sendPage.consent.send')}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
