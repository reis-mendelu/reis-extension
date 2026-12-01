import { useState } from 'react';
import { Send } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation';
import type { IsPageId } from '../../types/messages/base';
import { SendPageDialog } from './SendPageDialog';
import { useSendPage } from './useSendPage';

/**
 * "Poslat nám tuto stránku" and the consent dialog behind it. The tap is what
 * starts the fetch and the cleaning; nothing happens on render.
 */
export function SendPageButton({
  page,
  folderUrl,
  className = 'btn btn-primary btn-sm gap-2',
}: {
  page: IsPageId;
  folderUrl?: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const send = useSendPage(page, folderUrl);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          setOpen(true);
          void send.start();
        }}
      >
        <Send size={16} aria-hidden />
        {t('sendPage.unreadable.send')}
      </button>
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
    </>
  );
}
