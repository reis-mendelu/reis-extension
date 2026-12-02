import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, EyeOff, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '../../hooks/useTranslation';
import { useAppStore } from '../../store/useAppStore';
import { submitSuggestion } from '../../api/suggestions';
import { trackFeatureSignal } from '../../api/featureUsage';
import { requestDataConsent } from '../../utils/firefoxDataConsent';
import { logError } from '../../utils/reportError';
import { feedbackErrorKey } from '../Feedback/feedbackErrorKey';
import { useDialogFocus } from '../mobile/useDialogFocus';
import { PagePreview } from './PageConsentSummary';

/**
 * "Pomozte reIS s vaší školou" (UIS spec §5.1, §5.4): every page reIS reads
 * for the school, fetched and cleaned on the device, listed by name, readable
 * one by one, sent only on Odeslat. Nothing preselected (Planet49). The sheet
 * is the store's (createSchoolPagesSlice), so it outlives the Profil popup.
 * Mounted by both trees (AppOverlays, MobileApp); the row that opens it shows
 * at a derived school only.
 */
export function SchoolPagesDialog() {
  const { t } = useTranslation();
  const state = useAppStore((s) => s.schoolPages);
  const closeStore = useAppStore((s) => s.closeSchoolPages);
  const retry = useAppStore((s) => s.openSchoolPages);
  const isPhone = useAppStore((s) => s.isTouch && s.isNarrow);
  const [sending, setSending] = useState(false);
  const [shown, setShown] = useState<number | null>(null);
  const firstRef = useRef<HTMLButtonElement>(null);
  const lastRef = useRef<HTMLButtonElement>(null);
  const open = state.status !== 'closed';
  const ready = state.status === 'ready';
  const close = () => {
    if (sending) return;
    setShown(null);
    closeStore();
  };
  useDialogFocus(open, close, firstRef, lastRef);
  if (!open) return null;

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
      // reIS's own words, never IS text: the student typed nothing here.
      const result = await submitSuggestion(
        {
          type: 'bug',
          title: t('sendPage.school.reportTitle'),
          body: t('sendPage.school.reportBody'),
        },
        { pages: state.prepared.map((p) => ({ name: p.page, gzipBase64: p.gzipBase64 })) }
      );
      if (!result.ok) {
        toast.error(t(feedbackErrorKey(result.error)));
        return;
      }
      if (result.pageDropped) toast.warning(t('sendPage.school.someDropped'));
      else {
        toast.success(t('sendPage.school.sent'));
        // Counted when the pages arrived, as the per-screen send is.
        void trackFeatureSignal('school_pages_sent');
      }
      setShown(null);
      closeStore();
    } catch (err) {
      logError('SchoolPagesDialog.send', err);
      toast.error(t(feedbackErrorKey(undefined)));
    } finally {
      setSending(false);
    }
  };

  const names =
    state.status === 'ready' ? state.prepared.map((p) => t(`sendPage.pages.${p.page}`)) : [];

  return createPortal(
    <div
      className={`fixed inset-0 z-[60] flex justify-center text-left ${
        isPhone ? 'items-end' : 'items-center px-4'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="school-pages-title"
      data-testid="school-pages-dialog"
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
          <h3 id="school-pages-title" className="text-lg font-semibold text-base-content">
            {t('sendPage.school.title')}
          </h3>
          <button
            ref={firstRef}
            type="button"
            onClick={close}
            // aria-disabled, not disabled: a disabled button drops out of the
            // Tab order and the focus trap's boundary with it.
            aria-disabled={sending}
            aria-label={t('sendPage.consent.cancel')}
            className="btn btn-circle btn-ghost btn-sm text-base-content/75"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-3 p-5 text-sm text-base-content">
          {state.status === 'preparing' && (
            <p className="flex items-center gap-2 text-base-content/80">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {t('sendPage.school.preparing', { done: state.done, total: state.total || '…' })}
            </p>
          )}
          {state.status === 'failed' && (
            <div role="alert" className="space-y-3">
              <p>
                {state.reason === 'none'
                  ? t('sendPage.school.none')
                  : t(`sendPage.errors.${state.reason}`)}
              </p>
              {(state.reason === 'none' || state.reason === 'failed') && (
                <button type="button" className="btn btn-sm" onClick={() => void retry()}>
                  {t('mobile.loadFailed.retry')}
                </button>
              )}
            </div>
          )}
          {state.status === 'ready' && (
            <div data-testid="school-pages-summary" className="space-y-2">
              <p>{t('sendPage.school.line')}</p>
              <button
                type="button"
                className="btn btn-sm btn-ghost gap-2 px-2 text-base-content"
                aria-expanded={shown !== null}
                onClick={() => setShown((v) => (v === null ? 0 : null))}
              >
                {shown !== null ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
                {shown !== null ? t('sendPage.consent.hidePreview') : t('sendPage.consent.preview')}
              </button>
              {shown !== null && (
                <div className="space-y-2">
                  <label className="flex items-center gap-2">
                    <span className="text-xs text-base-content/70">
                      {t('sendPage.school.pick')}
                    </span>
                    <select
                      className="select select-bordered select-sm"
                      value={shown}
                      onChange={(e) => setShown(Number(e.target.value))}
                    >
                      {names.map((n, i) => (
                        <option key={n} value={i}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <PagePreview
                    html={state.prepared[shown]?.html ?? ''}
                    title={t('sendPage.consent.previewTitle')}
                  />
                </div>
              )}
            </div>
          )}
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
