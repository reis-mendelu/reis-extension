import { useCallback, useEffect, useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import { useNotificationFeed } from './useNotificationFeed';
import { useDeadlineAlerts } from './useDeadlineAlerts';
import { useViewer } from './useViewer';
import { isAlertSeen } from '../utils/novinky/buildDeadlineAlerts';
import { inStudentsNovinky } from '../utils/novinky/buildFeed';
import { isIsNoticeRow } from '../utils/isNoticeRows';
import {
  buildTimeline,
  type FeedSource,
  type HistoryEntry,
  type TimelineItem,
} from '../utils/novinky/timeline';

/**
 * Novinky as one chronological list, on both trees: today's IS rows and
 * society posts, and what the device remembers of the last 30 days
 * (utils/novinky/timeline). The bell on each tree mounts this, so the history
 * is written whenever reIS is open, not only when Novinky is, and the badge is
 * the number of bold rows.
 */
const NONE: HistoryEntry[] = [];

export function useNovinky() {
  const feed = useNotificationFeed();
  const { notifications, loading, readIds, markVisible } = feed;
  const { alerts } = useDeadlineAlerts();
  const seenIds = useAppStore((s) => s.notifications.seenDeadlineAlertIds);
  // A persona (the admin's "view as") shows the persona's rows only: the
  // device's history is the admin's own, kept for when they return to "Já".
  const persona = useAppStore((s) => !!s.impersonation);
  const saved = useAppStore((s) => s.novinkyHistory);
  const history = persona ? NONE : saved;
  const record = useAppStore((s) => s.recordNovinkyHistory);
  const postsLoaded = useAppStore((s) => s.notifications.status === 'success');
  const ready = useAppStore((s) => s.novinkyHistoryReady);
  const now = useAppStore((s) => s.now).getTime();
  const markNotificationsRead = useAppStore((s) => s.markNotificationsRead);
  const markDeadlineAlertsSeen = useAppStore((s) => s.markDeadlineAlertsSeen);
  const societies = useAppStore((s) => s.societies);
  const societyPrefs = useAppStore((s) => s.societyPrefs);
  const viewer = useViewer();

  const live = useMemo<FeedSource[]>(
    () => [
      ...alerts.map((alert) => ({ kind: 'alert' as const, alert })),
      ...notifications.map((notification) => ({ kind: 'notification' as const, notification })),
    ],
    [alerts, notifications]
  );

  useEffect(() => {
    if (ready && !persona) record(live, postsLoaded);
  }, [ready, persona, live, postsLoaded, record]);

  const items = useMemo(
    () =>
      buildTimeline(
        history,
        live,
        now,
        // An IS notice lives only while IS shows it and it is not muted
        // (utils/isNoticeRows): the history never brings one back.
        (s) =>
          s.kind === 'alert' ||
          (!isIsNoticeRow(s.notification) &&
            inStudentsNovinky(s.notification, { societies, viewer, societyPrefs }))
      ),
    [history, live, now, societies, viewer, societyPrefs]
  );

  const isUnread = useCallback(
    (it: TimelineItem) =>
      it.source.kind === 'alert'
        ? !isAlertSeen(it.source.alert, seenIds)
        : !readIds.has(it.source.notification.id),
    [seenIds, readIds]
  );

  const unreadCount = useMemo(() => items.filter(isUnread).length, [items, isUnread]);

  /** Opening Novinky is reading it: every row on the list, remembered ones too. */
  const markAllRead = useCallback(
    (shown: TimelineItem[]) => {
      const unread = shown.filter(isUnread);
      const notes = unread.flatMap((it) =>
        it.source.kind === 'notification' ? [it.source.notification.id] : []
      );
      const alertIds = unread.flatMap((it) =>
        it.source.kind === 'alert' ? [it.source.alert.id, ...(it.source.alert.parts ?? [])] : []
      );
      if (notes.length) void markNotificationsRead(notes);
      if (alertIds.length) void markDeadlineAlertsSeen(alertIds);
    },
    [isUnread, markNotificationsRead, markDeadlineAlertsSeen]
  );

  // `feed` for the extension's bell, which opens and closes through it: a
  // second useNotificationFeed there would poll the feed twice.
  return { items, unreadCount, isUnread, markAllRead, loading, markVisible, feed };
}
