import { useState } from 'react';
import { FileCode } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { useTranslation } from '../../hooks/useTranslation';
import { PagePreview } from '../SendPage/PageConsentSummary';

/**
 * An IS page a student sent with a report (send-page, UIS spec §5.6). The
 * bytes load when an admin opens it; the page is untrusted HTML and is shown
 * only in PagePreview's sandboxed iframe, which runs nothing and loads nothing.
 */
/** The student's own name for the page; the raw id for one this build does not know. */
function pageLabel(t: (k: string) => string, name: string): string {
  const key = `sendPage.pages.${name}`;
  const label = t(key);
  return label === key ? name : label;
}

export function SuggestionPage({ id, name }: { id: number; name: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const loaded = useAppStore((s) => s.suggestionPages[`${id}:${name}`]);
  const load = useAppStore((s) => s.loadSuggestionPage);

  return (
    <div className="mt-2" data-testid="suggestion-page">
      <div className="flex flex-wrap items-center gap-2">
        <span className="badge badge-sm badge-ghost">
          {t('admin.pageBadge', { page: pageLabel(t, name) })}
        </span>
        <button
          type="button"
          className="btn btn-xs btn-outline gap-1"
          aria-expanded={open}
          onClick={() => {
            setOpen((v) => !v);
            if (!open) void load(id, name);
          }}
        >
          <FileCode size={12} aria-hidden="true" />
          {open ? t('admin.hidePage') : t('admin.showPage')}
        </button>
      </div>
      {open &&
        (loaded === undefined || loaded === 'loading' ? (
          <p className="mt-2 text-xs text-base-content/70">{t('admin.attachmentsLoading')}</p>
        ) : loaded === 'error' ? (
          <p className="mt-2 text-xs text-error">{t('admin.attachmentsError')}</p>
        ) : loaded === '' ? (
          <p className="mt-2 text-xs text-base-content/70">{t('admin.pageGone')}</p>
        ) : (
          <div className="mt-2">
            <PagePreview html={loaded} title={t('admin.pageTitle')} />
          </div>
        ))}
    </div>
  );
}
