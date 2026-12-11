import { useEffect, useState } from 'react';
import type { DeadlineAlert } from '../../hooks/useDeadlineAlerts';
import type { SpolekNotification } from '../../services/spolky/types';
import type { TimelineItem } from '../../utils/novinky/timeline';
import { DeadlineAlertItem } from './DeadlineAlertItem';
import { NotificationRow } from './NotificationRow';

/** New points and a new box open the subject's Záznamník; a new date opens Zkoušky. */
const opensSubject = (a: DeadlineAlert) =>
  a.type === 'zaznamnik-points' || a.type === 'assignment-new';

/**
 * Novinky's rows, newest first, on both trees: the phone's Novinky sheet and
 * the extension's bell dropdown render this one list (useNovinky), so the
 * order, the look and what reading does cannot drift apart.
 *
 * Opening it reads it, as before, and the bell clears. The rows that were
 * unread stay bold while the list is open, the way Slack keeps "new" until
 * you leave: marked and unbolded in the same frame, the bold would never be
 * seen at all.
 */
export function NovinkyList({
  items,
  isUnread,
  markAllRead,
  onOpenNews,
  onOpenExams,
  onOpenNotification,
  opensSomewhere,
  onVisible,
}: {
  items: TimelineItem[];
  isUnread: (it: TimelineItem) => boolean;
  markAllRead: (shown: TimelineItem[]) => void;
  /** A row about a subject opens it on Záznamník. */
  onOpenNews?: (alert: DeadlineAlert) => void;
  /** A "Nový termín" row opens Zkoušky, where the new date is. */
  onOpenExams?: () => void;
  onOpenNotification: (n: SpolekNotification) => void;
  opensSomewhere: (n: SpolekNotification) => boolean;
  onVisible: (id: string) => void;
}) {
  // What was unread while this list has been open: it stays bold until it
  // closes. Adjusted during render, React's pattern for state that follows a
  // prop, so the first frame is already bold.
  const [held, setHeld] = useState<ReadonlySet<string>>(() => new Set());
  const fresh = items.filter((it) => isUnread(it) && !held.has(it.key)).map((it) => it.key);
  if (fresh.length) setHeld(new Set([...held, ...fresh]));

  // Following the list, not the mount: on a cold open it can still be filling.
  useEffect(() => {
    markAllRead(items);
  }, [items, markAllRead]);

  if (!items.length) return null;
  return (
    <ul className="flex flex-col">
      {items.map((it) => {
        const unread = isUnread(it) || held.has(it.key);
        if (it.source.kind === 'alert') {
          const alert = it.source.alert;
          const open =
            alert.type === 'exam-new-term'
              ? onOpenExams && (() => onOpenExams())
              : opensSubject(alert)
                ? onOpenNews
                : undefined;
          return (
            <DeadlineAlertItem
              key={it.key}
              alert={alert}
              arrivedAt={it.arrivedAt}
              unread={unread}
              onOpenSubject={open}
            />
          );
        }
        const n = it.source.notification;
        return (
          <NotificationRow
            key={it.key}
            notification={n}
            arrivedAt={it.arrivedAt}
            unread={unread}
            onVisible={it.live ? () => onVisible(n.id) : undefined}
            onOpen={() => onOpenNotification(n)}
            clickable={opensSomewhere(n)}
          />
        );
      })}
    </ul>
  );
}
