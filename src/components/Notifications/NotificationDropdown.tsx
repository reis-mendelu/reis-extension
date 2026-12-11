import { Bell, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { NovinkyList } from './NovinkyList';
import { QuestionList } from '../Questions/QuestionList';
import { ReisForClaudeRow } from './ReisForClaudeRow';
import { useReisForClaude } from '../../hooks/useReisForClaude';
import { useQuestions } from '../../hooks/useQuestions';
import { useOpenNotification } from '../../hooks/useOpenNotification';
import { useTranslation } from '../../hooks/useTranslation';
import type { DeadlineAlert } from '../../hooks/useDeadlineAlerts';
import type { useNovinky } from '../../hooks/useNovinky';
import { useIsMobile } from '../../hooks/ui/useIsMobile';
import { useScreenSignal } from '../../hooks/useScreenSignal';

interface NotificationDropdownProps {
  /** The bell's own useNovinky: one list for the badge and the rows. */
  novinky: ReturnType<typeof useNovinky>;
  onClose: () => void;
  /** Switches the extension to its map view, where the tapped event is selected. */
  onShowMap: () => void;
  dropdownRef: React.RefObject<HTMLDivElement | null>;
  /** Opens a subject's drawer on Záznamník: the "Nové body" row. */
  onOpenSubject?: (alert: DeadlineAlert) => void;
  /** Switches to Zkoušky: the "Nový termín" row. */
  onShowExams?: () => void;
}

export function NotificationDropdown({
  novinky,
  onClose,
  onShowMap,
  dropdownRef,
  onOpenSubject,
  onShowExams,
}: NotificationDropdownProps) {
  useScreenSignal('screen_notifications');
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const questions = useQuestions();
  const reisForClaude = useReisForClaude();
  const { items, isUnread, markAllRead, loading, markVisible } = novinky;
  const hasContent = items.length > 0 || questions.visible.length > 0 || reisForClaude.visible;
  // The phone's Novinky sheet runs this same hook. A row without a link used to
  // be a disabled button here while the phone opened it on the map.
  const { opensSomewhere, openNotification } = useOpenNotification({
    onClose,
    showMap: onShowMap,
  });

  const notificationList = (
    <div className="flex flex-col">
      {/* First: the dropdown is 320px tall, and only the top fits unscrolled.
          The phone's Novinky sheet mounts it too (questionsOnBothTrees.test.ts). */}
      <div className="flex flex-col gap-2 px-3 pt-3 empty:hidden">
        <QuestionList />
        {/* Extension only (phoneHasNoReisForClaude.test.ts). */}
        <ReisForClaudeRow />
      </div>
      {loading && !hasContent ? (
        <div className="p-4 text-center text-base-content/60">{t('notifications.loading')}</div>
      ) : !hasContent ? (
        <div className="p-8 text-center text-base-content/60">
          <Bell size={48} className="mx-auto mb-2 opacity-40" />
          <p>{t('notifications.empty')}</p>
        </div>
      ) : (
        <NovinkyList
          items={items}
          isUnread={isUnread}
          markAllRead={markAllRead}
          onVisible={markVisible}
          onOpenNotification={(n) => void openNotification(n)}
          opensSomewhere={opensSomewhere}
          onOpenExams={
            onShowExams &&
            (() => {
              onClose();
              onShowExams();
            })
          }
          onOpenNews={
            onOpenSubject &&
            ((a) => {
              onClose();
              onOpenSubject(a);
            })
          }
        />
      )}
    </div>
  );

  if (isMobile) {
    return createPortal(
      <div
        ref={dropdownRef}
        className="fixed inset-0 z-50 bg-base-100 flex flex-col"
        // Full-screen and top-anchored: at targetSdk 36 the WebView draws under
        // the status bar and camera cutout, so this surface must inset itself.
        // --safe-top is 0 off-device, making this a no-op on desktop.
        style={{ paddingTop: 'var(--safe-top, 0px)' }}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-base-300">
          <h3 className="font-semibold text-lg text-base-content">{t('notifications.title')}</h3>
          <button onClick={onClose} className="p-1 hover:bg-base-300 rounded">
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{notificationList}</div>
      </div>,
      document.body
    );
  }

  return (
    <div
      ref={dropdownRef}
      className="absolute right-0 top-12 z-50 w-96 bg-base-100 border border-base-300 rounded-lg shadow-xl max-h-[320px] overflow-hidden flex flex-col"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-base-300">
        <h3 className="font-semibold text-lg text-base-content">{t('notifications.title')}</h3>
        <button onClick={onClose} className="p-1 hover:bg-base-300 rounded">
          <X size={16} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">{notificationList}</div>
    </div>
  );
}
