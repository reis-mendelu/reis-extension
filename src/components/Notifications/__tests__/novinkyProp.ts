import { vi } from 'vitest';
import type { DeadlineAlert } from '../../../hooks/useDeadlineAlerts';
import type { useNovinky } from '../../../hooks/useNovinky';
import type { SpolekNotification } from '../../../services/spolky/types';
import { buildTimeline, type FeedSource } from '../../../utils/novinky/timeline';

/** The dropdown's `novinky` prop for a test: today's rows, no history, all unread. */
export function novinkyOf({
  notifications = [],
  alerts = [],
  loading = false,
  markVisible = vi.fn(),
}: {
  notifications?: SpolekNotification[];
  alerts?: DeadlineAlert[];
  loading?: boolean;
  markVisible?: (id: string) => void;
}): ReturnType<typeof useNovinky> {
  const live: FeedSource[] = [
    ...alerts.map((alert) => ({ kind: 'alert' as const, alert })),
    ...notifications.map((notification) => ({ kind: 'notification' as const, notification })),
  ];
  const items = buildTimeline([], live, Date.now());
  return {
    items,
    unreadCount: items.length,
    isUnread: () => true,
    markAllRead: vi.fn(),
    loading,
    markVisible,
    feed: {} as ReturnType<typeof useNovinky>['feed'],
  };
}
