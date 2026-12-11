import type { SpolekNotification } from '../../services/spolky/types';
import { isIsNoticeRow } from '../../utils/isNoticeRows';
import { NotificationItem } from './NotificationItem';
import { IsNoticeItem } from './IsNoticeItem';

/**
 * One society or IS-notice row, for BOTH trees (the extension's bell dropdown
 * and the phone's Novinky sheet), so an IS notice unfolds its text on either:
 * chosen here once rather than by a condition each list has to remember.
 */
export function NotificationRow({
  notification,
  arrivedAt,
  unread,
  onOpen,
  onVisible,
  clickable,
}: {
  notification: SpolekNotification;
  arrivedAt: number;
  unread: boolean;
  onOpen: () => void;
  onVisible?: () => void;
  clickable?: boolean;
}) {
  if (isIsNoticeRow(notification)) {
    return (
      <IsNoticeItem
        notification={notification}
        arrivedAt={arrivedAt}
        unread={unread}
        onOpen={onOpen}
        onVisible={onVisible}
      />
    );
  }
  return (
    <NotificationItem
      notification={notification}
      arrivedAt={arrivedAt}
      unread={unread}
      onClick={onOpen}
      onVisible={onVisible}
      clickable={clickable}
    />
  );
}
