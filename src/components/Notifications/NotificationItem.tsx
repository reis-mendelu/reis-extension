import { useRef, useEffect } from 'react';
import { Bell, ChevronRight } from 'lucide-react';
import type { SpolekNotification } from '../../services/spolky';
import { useAppStore } from '../../store/useAppStore';
import { useTranslation } from '../../hooks/useTranslation';
import { formatEventWhen, formatEventCountdown } from '../CampusMap/eventWhen';

/**
 * `clickable` is the affordance, not the link. A notification IS a
 * `spolky_events` row, so both the phone's Novinky sheet and the extension's
 * dropdown can open one on the map whether or not the author set a `url` — a
 * control that acts has to look like it does. Both pass it from
 * `useOpenNotification`; the link-only default is for a caller that cannot.
 *
 * The row itself is `ExamRowCard`'s: accent rail, title over muted subtitle,
 * right column of meta. It used to be a 40px circular avatar and a single bold
 * line, which put its text 48px right of the deadline rows it was stacked
 * against — the misalignment students reported.
 *
 * The society's logo leads the row, because on this surface the sender IS the
 * message: "SU PEF sent you something" is mostly a question of WHO, not what.
 * It was briefly removed on the grounds that the glyph carried nothing — true
 * of the generic admin bell, wrong about a society mark, which is the fastest
 * thing on the row to recognise.
 *
 * What it does NOT go back to is the 40px circle. That indented this row's text
 * 48px further than the deadline rows stacked against it, which is the
 * misalignment students reported. The mark now sits in the same 32px slot a
 * deadline's icon occupies, so both kinds of row share one left edge and the
 * slot means the same thing in both: what kind of thing is this, at a glance.
 */
export function NotificationItem({
  notification,
  onClick,
  onVisible,
  clickable,
  expanded,
  bare,
}: {
  notification: SpolekNotification;
  onClick: () => void;
  onVisible?: () => void;
  clickable?: boolean;
  /** Set when the row unfolds in place (IsNoticeItem): the chevron points down while open. */
  expanded?: boolean;
  /** No card of its own: the row sits inside one that also holds its text. */
  bare?: boolean;
}) {
  const { t, language } = useTranslation();
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!onVisible || !ref.current) return;
    const obs = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            onVisible();
            obs.unobserve(ref.current!);
          }
        }),
      { threshold: 0.5 }
    );
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [onVisible]);

  const assocId = notification.associationId || 'admin';
  // Academic rows are reIS's own — the deadline feed, not a society's — and
  // there is no profile to name. `t` gives them the app's name instead of a
  // blank line, which would collapse the row to a different height.
  const society = useAppStore((s) => s.societies[assocId]);
  const source = society?.name ?? t('notifications.fromReis');
  // The catalog itself, never resolveSociety: that would turn an id that is not
  // a society (reIS announcements, academic rows) into a neutral tile. A row
  // with no society keeps the tinted bell.
  const logo = society?.logo ?? null;

  const d = new Date(notification.expiresAt);
  const now = new Date();
  const diffDays = Math.round(
    (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() -
      new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) /
      86400000
  );
  const expiryLabel =
    diffDays === 0
      ? t('common.today')
      : diffDays === 1
        ? t('notifications.tomorrow')
        : `${d.getDate()}.${d.getMonth() + 1}.`;

  // An event says WHEN and WHERE on its second line ("St 9. 12. · 17:00 ·
  // Orlí 36") and how far off it is on the right ("za 4 dny"), in the same
  // words as the map (formatEventWhen). The row used to show the society's name
  // and a bare "9.12." taken from its expiry: no weekday, no time, no place.
  // The society is still the logo in the leading slot.
  // A row with no event day (reIS's own, or a cache from before startsAt) keeps
  // the sender and the expiry date.
  const when = eventWhen(notification);
  const locale = language === 'en' ? 'en-US' : 'cs-CZ';
  const place = notification.venueKind === 'tba' ? null : notification.location?.trim() || null;
  const whenText = when ? formatEventWhen(when, locale, t, now, { absolute: true }) : null;
  // Null for an event already running: its "Probíhá" says it, so the right
  // column stays empty rather than repeat it with the expiry date.
  const countdown = when ? formatEventCountdown(when, t, now) : null;

  const isClickable = clickable ?? !!notification.link;
  // Today and tomorrow are the rows a student is deciding about right now, so
  // they get the full-strength weight; a date three weeks out is reference, not
  // a prompt. Weight rather than colour, for the same reason the deadline row's
  // time is not amber — lime on the light theme's base-100 does not reach AA.
  const isSoon = !when && diffDays <= 1;

  return (
    <button
      ref={ref}
      onClick={onClick}
      // `cursor-default` only tells a MOUSE the row is inert. Left enabled, it
      // stays a focus stop that announces itself as an actionable control and
      // then swallows its own activation — so the row is disabled outright, and
      // the cursor rule is what a pointer sees of the same decision.
      disabled={!isClickable}
      aria-expanded={expanded}
      className={`flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left transition-colors ${bare ? '' : 'border border-base-300 bg-base-100'} ${isClickable ? 'cursor-pointer hover:bg-base-200' : 'cursor-default'}`}
    >
      {logo ? (
        <img
          src={logo}
          alt=""
          className="h-8 w-8 flex-shrink-0 rounded-lg object-cover"
          // Logos load from Supabase Storage over the network, so a failed load
          // is ordinary. Falling back to the tinted
          // bell keeps the slot filled at the same size, so a missing image
          // cannot shift the row's text out of line with its neighbours.
          onError={(e: React.SyntheticEvent<HTMLImageElement, Event>) => {
            e.currentTarget.style.display = 'none';
            e.currentTarget.nextElementSibling?.classList.remove('hidden');
          }}
        />
      ) : null}
      <span
        className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ${logo ? 'hidden' : ''}`}
      >
        <Bell size={16} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-md font-bold text-base-content">{notification.title}</span>
        {whenText ? (
          // The when in full strength, the place muted after it (mockup m1).
          <span className="truncate text-2sm">
            <span className="font-semibold text-base-content">{whenText}</span>
            {place && <span className="text-base-content/60">{` · ${place}`}</span>}
          </span>
        ) : (
          <span className="truncate text-2sm text-base-content/60">{source}</span>
        )}
      </span>
      {when ? (
        // The countdown as a soft badge ("za 3 dny"), the one thing on the
        // row that says how soon (mockup m1).
        countdown && (
          <span className="badge badge-soft badge-primary badge-sm flex-shrink-0 whitespace-nowrap font-bold">
            {countdown}
          </span>
        )
      ) : (
        <span
          className={`flex-shrink-0 whitespace-nowrap text-2sm ${isSoon ? 'font-bold text-base-content' : 'text-base-content/60'}`}
        >
          {expiryLabel}
        </span>
      )}
      {isClickable && (
        <ChevronRight
          size={16}
          className={`flex-shrink-0 text-base-content/40 transition-transform ${expanded ? 'rotate-90' : ''}`}
          aria-hidden
        />
      )}
    </button>
  );
}

/** The event's day, end and time, or null for a row that is not a dated event. */
function eventWhen(n: SpolekNotification) {
  if (!n.startsAt || n.source === 'is') return null;
  // A cache written before endDate was fetched still knows the end: it is the
  // expiry (end_date || date), and differs from the start only on a trip.
  const expiry = n.expiresAt?.slice(0, 10) ?? null;
  const endDate = n.endDate !== undefined ? n.endDate : expiry !== n.startsAt ? expiry : null;
  return { date: n.startsAt, endDate, time: n.time ?? null };
}
