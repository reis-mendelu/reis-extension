import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import type { PreparedPage } from '../../api/sendPage/preparePage';
import { previewDoc } from '../../utils/sendPage/previewDoc';

/**
 * What a student is about to send (UIS spec §5.4): one line, and the cleaned
 * page itself behind "Zobrazit, co odešleme" (Q28). Short on purpose (Dominik,
 * 2026-12-01: "too much text"): what cleaning cannot catch is said in the
 * privacy policy, and the preview is the defence. Shared by the send-page
 * dialog and the report form, on both trees.
 */
export function PageConsentSummary({ prepared }: { prepared: PreparedPage }) {
  const { t } = useTranslation();
  const [showPreview, setShowPreview] = useState(false);

  return (
    <div className="space-y-2 text-sm text-base-content" data-testid="send-page-summary">
      <p>{t('sendPage.consent.line')}</p>
      <button
        type="button"
        className="btn btn-sm btn-ghost gap-2 px-2 text-base-content"
        aria-expanded={showPreview}
        onClick={() => setShowPreview((v) => !v)}
      >
        {showPreview ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
        {showPreview ? t('sendPage.consent.hidePreview') : t('sendPage.consent.preview')}
      </button>
      {showPreview && (
        <PagePreview html={prepared.html} title={t('sendPage.consent.previewTitle')} />
      )}
    </div>
  );
}

/**
 * The cleaned page in a sandboxed iframe with a CSP that loads nothing: no
 * script runs, no request leaves. Also used by the admin console, where the
 * page is untrusted input.
 */
export function PagePreview({ html, title }: { html: string; title: string }) {
  return (
    <iframe
      sandbox=""
      srcDoc={previewDoc(html)}
      title={title}
      data-testid="send-page-preview"
      // The page is IS's own markup on a white sheet whatever the theme: it
      // is shown as IS drew it, and its text is dark.
      className="h-72 w-full rounded-lg border border-base-300 bg-white"
    />
  );
}
