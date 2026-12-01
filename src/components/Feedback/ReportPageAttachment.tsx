import { Loader2 } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { PageConsentSummary } from '../SendPage/PageConsentSummary';
import type { SendPageState } from '../SendPage/useSendPage';
import type { IsPageId } from '../../types/messages/base';

interface Props {
  page: IsPageId;
  checked: boolean;
  onChange: (checked: boolean) => void;
  state: SendPageState;
}

/**
 * The Chyba form's IS-page attachment (UIS spec §5.1). Unticked on every open
 * (Planet49); ticking it fetches and cleans the page on the device and shows
 * what would be sent, with the same summary and preview as the send-page
 * dialog. Nothing leaves until the form is sent.
 */
export function ReportPageAttachment({ page, checked, onChange, state }: Props) {
  const { t } = useTranslation();
  return (
    <div data-testid="report-page-attachment" className="space-y-2">
      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="checkbox"
          className="checkbox-primary checkbox checkbox-sm mt-0.5"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="text-sm text-base-content">
          {t('sendPage.attach.label', { page: t(`sendPage.pages.${page}`) })}
          <span className="block text-xs text-base-content/70">{t('sendPage.attach.hint')}</span>
        </span>
      </label>
      {checked && state.status === 'preparing' && (
        <p className="flex items-center gap-2 pl-7 text-xs text-base-content/80">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {t('sendPage.consent.preparing')}
        </p>
      )}
      {checked && state.status === 'failed' && (
        <p role="alert" className="pl-7 text-xs text-error">
          {t(`sendPage.errors.${state.reason}`)}
        </p>
      )}
      {checked && state.status === 'ready' && (
        <div className="rounded-lg bg-base-200 p-3">
          <PageConsentSummary prepared={state.prepared} />
        </div>
      )}
    </div>
  );
}
