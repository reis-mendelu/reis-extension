import { useState } from 'react';
import { ExternalLink, FileQuestion, Send } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import { useAppStore } from '../../store/useAppStore';
import { isPageRequest } from '../../utils/sendPage/isPages';
import type { IsPageId } from '../../types/messages/base';
import { SendPageDialog } from './SendPageDialog';
import { useSendPage } from './useSendPage';

/**
 * "reIS could not read the page", as opposed to "IS says you have nothing"
 * (UIS spec §4). Shown where a screen would show its empty state, and only
 * when the last sync that fetched the page could not read it and there is no
 * cached data to show instead. Shared by both trees; the phone shows it for
 * MENDELU too.
 */
export function UnreadablePage({ page, className = '' }: { page: IsPageId; className?: string }) {
  const { t } = useTranslation();
  const studium = useAppStore((s) => s.studiumId);
  const obdobi = useAppStore((s) => s.obdobiId);
  const studentId = useAppStore((s) => s.studentId);
  const send = useSendPage(page);
  const [open, setOpen] = useState(false);
  const link = studium
    ? isPageRequest(page, { studium, obdobi: obdobi ?? '', userId: studentId || null })?.open
    : undefined;

  return (
    <div
      data-testid={`unreadable-${page}`}
      className={`flex flex-col items-center justify-center gap-3 px-6 py-8 text-center ${className}`}
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-warning/15 text-warning">
        <FileQuestion size={28} aria-hidden />
      </div>
      <h2 className="font-display text-lg font-bold text-base-content">
        {t('sendPage.unreadable.title')}
      </h2>
      <p className="max-w-xs text-sm text-base-content/70">{t('sendPage.unreadable.body')}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          className="btn btn-primary btn-sm gap-2"
          onClick={() => {
            setOpen(true);
            void send.start();
          }}
        >
          <Send size={16} aria-hidden />
          {t('sendPage.unreadable.send')}
        </button>
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost btn-sm gap-2 text-base-content"
          >
            <ExternalLink size={16} aria-hidden />
            {t('sendPage.unreadable.openInIs')}
          </a>
        )}
      </div>
      {open && (
        <SendPageDialog
          page={page}
          state={send.state}
          onRetry={() => void send.start()}
          onClose={() => {
            send.reset();
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}
