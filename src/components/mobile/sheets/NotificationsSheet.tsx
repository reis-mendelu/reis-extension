import { useEffect } from 'react';
import { Bell } from 'lucide-react';
import { Sheet } from '../primitives/Sheet';
import { SheetHeader } from '../primitives/SheetHeader';
import { useNovinky } from '../../../hooks/useNovinky';
import { useOpenNotification } from '../../../hooks/useOpenNotification';
import { NovinkyList } from '../../Notifications/NovinkyList';
import { QuestionList } from '../../Questions/QuestionList';
import { useQuestions } from '../../../hooks/useQuestions';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAppStore } from '../../../store/useAppStore';
import { NotificationsOffBanner } from './NotificationsOffBanner';
import { AppUpdateRow } from './AppUpdateRow';
import { SupportAppealRow } from './SupportAppealRow';
import { markSupportRowSeen } from '../../../mobile/supportAppeal';
import { visibleSupportRow } from '../../../utils/supportRowVisible';
import { useScreenSignal } from '../../../hooks/useScreenSignal';

export interface NotificationsSheetProps {
  onClose: () => void;
}

/**
 * The phone's whole Novinky surface: the same `useNovinky` list and
 * `NovinkyList` rows as the extension's `NotificationDropdown`, newest first,
 * not a second implementation of it.
 */
export function NotificationsSheet({ onClose }: NotificationsSheetProps) {
  useScreenSignal('screen_notifications');
  const { t } = useTranslation();
  const { items, isUnread, markAllRead, loading, markVisible } = useNovinky();
  const questions = useQuestions();
  const appUpdate = useAppStore((s) => s.appUpdate);
  const markAppUpdateSeen = useAppStore((s) => s.markAppUpdateSeen);
  const supportRow = useAppStore(visibleSupportRow);
  const hasContent =
    items.length > 0 || questions.visible.length > 0 || !!appUpdate || !!supportRow;
  const setMobileTab = useAppStore((s) => s.setMobileTab);
  const pushSheet = useAppStore((s) => s.pushSheet);

  // The bell counts "Nová verze reISu" too; opening the sheet with it in is
  // seeing it, once per version (createAppUpdateSlice).
  useEffect(() => {
    if (appUpdate) markAppUpdateSeen();
  }, [appUpdate, markAppUpdateSeen]);

  // Podpořit reIS's row likewise: seen once per ask. Seeing is not answering;
  // only its button or "Teď ne" moves the next ask (utils/supportAppeal).
  useEffect(() => {
    if (supportRow) void markSupportRowSeen();
  }, [supportRow]);

  // Novinky's open logic is shared with the extension's bell dropdown; only
  // where the map lives differs — here it is a tab.
  const { opensSomewhere, openNotification } = useOpenNotification({
    onClose,
    showMap: () => setMobileTab('map'),
  });

  return (
    <Sheet size="full" onClose={onClose}>
      <SheetHeader title={t('notifications.title')} onClose={onClose} />
      <div className="flex-1 overflow-y-auto px-4 pb-6 pt-1">
        <NotificationsOffBanner />
        {/* First: until it is tapped, the rest of reIS may be reading IS wrong. */}
        <div className="pb-1 pt-1 empty:hidden">
          <AppUpdateRow />
        </div>
        {/* The console's questions first, so they are on screen without
            scrolling however long the feed. */}
        <div className="pb-1 pt-1 empty:hidden">
          <QuestionList />
        </div>
        {/* Podpořit reIS (launch, appeal or expiry), phone only: after what
            the student may have to act on. */}
        <div className="pb-1 pt-1 empty:hidden">
          <SupportAppealRow />
        </div>
        {loading && !items.length && !hasContent ? (
          <div className="p-6 text-center text-base text-base-content/60">
            {t('notifications.loading')}
          </div>
        ) : !hasContent ? (
          <div className="flex flex-col items-center gap-2 p-10 text-center text-base-content/60">
            <Bell size={40} className="opacity-40" />
            <p>{t('notifications.empty')}</p>
          </div>
        ) : (
          // Flush to the sheet's edges, as Teams' list is: the rows bring their own padding.
          <div className="-mx-4">
            <NovinkyList
              items={items}
              isUnread={isUnread}
              markAllRead={markAllRead}
              onVisible={markVisible}
              onOpenNotification={(n) => void openNotification(n)}
              opensSomewhere={opensSomewhere}
              onOpenExams={() => {
                onClose();
                setMobileTab('exams');
              }}
              onOpenNews={(a) =>
                a.courseCode &&
                pushSheet({
                  kind: 'subjectDrawer',
                  courseCode: a.courseCode,
                  courseName: a.title,
                  courseId: a.courseId,
                  initialTab: 'zaznamnik',
                })
              }
            />
          </div>
        )}
      </div>
    </Sheet>
  );
}
