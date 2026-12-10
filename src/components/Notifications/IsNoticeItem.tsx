import { useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { SpolekNotification } from '../../services/spolky/types';
import { useTranslation } from '../../hooks/useTranslation';
import { NotificationItem } from './NotificationItem';
import { currentSchool } from '../../utils/school';

/**
 * A notice from the student's own IS home page, in Novinky under MENDELU
 * (utils/isNoticeRows). Unlike a society row, the tap unfolds the notice's
 * text in place: the text IS the notice ("Nový design UIS" is OIT's
 * announcement; its link is only the test site it mentions). The link is a
 * button under the text, and only that button leaves the app.
 *
 * Same row as every other one; the text unfolds under it, indented to the
 * title.
 */
export function IsNoticeItem({
  notification,
  arrivedAt,
  unread,
  onOpen,
  onVisible,
}: {
  notification: SpolekNotification;
  arrivedAt: number;
  unread: boolean;
  onOpen: () => void;
  onVisible?: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const textRef = useRef<HTMLDivElement>(null);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    // The extension's bell is a 320px dropdown that scrolls: unfolded near its
    // bottom edge, the text and its button would open out of sight.
    if (next) requestAnimationFrame(() => textRef.current?.scrollIntoView?.({ block: 'nearest' }));
  };
  const toIs = isIsLink(notification.link);

  return (
    <NotificationItem
      notification={notification}
      arrivedAt={arrivedAt}
      unread={unread}
      onClick={toggle}
      onVisible={onVisible}
      clickable
      expanded={open}
    >
      {open && (
        // Indented to the title (8px gutter + 40px mark + two 10px gaps + 6px padding).
        <div ref={textRef} className="flex flex-col items-start gap-2.5 pb-3 pl-[74px] pr-4">
          <p className="whitespace-pre-line text-sm text-base-content/80">{notification.body}</p>
          {notification.link && (
            <button type="button" className="btn btn-outline btn-sm" onClick={onOpen}>
              <ExternalLink size={14} aria-hidden />
              {toIs ? t('notifications.openInIs') : t('notifications.openLink')}
            </button>
          )}
        </div>
      )}
    </NotificationItem>
  );
}

function isIsLink(link: string | undefined): boolean {
  try {
    return !!link && new URL(link).host === currentSchool.host;
  } catch {
    return false;
  }
}
