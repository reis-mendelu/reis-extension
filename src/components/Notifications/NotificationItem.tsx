import { useRef, useEffect } from 'react';
import { Bell } from 'lucide-react';
import type { SpolekNotification } from '../../services/spolky';
import { useAppStore } from '../../store/useAppStore';
import { useTranslation } from '../../hooks/useTranslation';
import { formatEventWhen } from '../CampusMap/eventWhen';
import { eventWhenOf, eventPlaceOf } from '../../utils/novinky/eventWhenOf';
import { ageLabel } from '../../utils/novinky/rowTime';
import { SocietyLogo } from '../SocietyLogo';
import { NovinkyIcon, NovinkyRow } from './NovinkyRow';

/**
 * A society's post, reIS's own, or an IS notice, as a Novinky row on both
 * trees. The society's logo is the mark, in the same rounded square as an IS
 * row's icon (a circle cut the MENDELU "M", Dominik 10 Dec 2026). The line
 * under the title says when and where ("St 9. 12. · 17:00 · Orlí 36") in the
 * map's words (formatEventWhen); a row with no event day names its sender.
 * The right side is when the row arrived.
 *
 * `clickable` is the affordance, not the link: a post is a `spolky_events` row
 * and opens on the map whether or not it has a URL (useOpenNotification).
 */
export function NotificationItem({
  notification,
  arrivedAt,
  unread,
  onClick,
  onVisible,
  clickable,
  expanded,
  children,
}: {
  notification: SpolekNotification;
  arrivedAt: number;
  unread: boolean;
  onClick: () => void;
  onVisible?: () => void;
  clickable?: boolean;
  /** Set when the row unfolds in place (IsNoticeItem). */
  expanded?: boolean;
  children?: React.ReactNode;
}) {
  const { t, language } = useTranslation();
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!onVisible || !el) return;
    const obs = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            onVisible();
            obs.unobserve(el);
          }
        }),
      { threshold: 0.5 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [onVisible]);

  // The catalog itself, never resolveSociety: an id that is not a society
  // (reIS's own posts) keeps the bell rather than a neutral glyph tile.
  const society = useAppStore((s) => s.societies[notification.associationId || 'admin']);
  const now = useAppStore((s) => s.now);
  const when = eventWhenOf(notification);
  const place = eventPlaceOf(notification);
  const locale = language === 'en' ? 'en-US' : 'cs-CZ';
  const whenText = when ? formatEventWhen(when, locale, t, now, { absolute: true }) : null;
  const body = whenText
    ? [whenText, place].filter(Boolean).join(' · ')
    : (society?.name ?? t('notifications.fromReis'));

  const mark = society ? (
    <SocietyLogo society={society} className="h-10 w-10 rounded-xl text-sm" />
  ) : (
    <NovinkyIcon>
      <Bell size={19} aria-hidden />
    </NovinkyIcon>
  );

  return (
    <NovinkyRow
      rowRef={ref}
      mark={mark}
      title={notification.title}
      body={body}
      right={ageLabel(arrivedAt, now.getTime(), t)}
      unread={unread}
      onClick={(clickable ?? !!notification.link) ? onClick : undefined}
      expanded={expanded}
    >
      {children}
    </NovinkyRow>
  );
}
