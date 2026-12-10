import { eventEmojiSrc } from '../../data/eventEmoji';
import { useTranslation } from '../../hooks/useTranslation';
import type { MapEvent } from '../../types/events';

/**
 * A day's society events in a week, on both trees: a tag under the day's
 * name, Google Calendar's way with an emoji (Dominik, 10. 12.). One event
 * shows its emoji and as much of its title as the column holds; more show the
 * first one's emoji and the count ("4 akce", or "4" in a phone's column). A
 * multi-day event alone on its days runs across them (`span`, from
 * `weekEventChips`).
 *
 * The look is Den's strip (DayEventStrip), so the day and the week say "a
 * society event" the same way. The title is clipped, not ellipsised: in a
 * phone's 55px column an ellipsis costs one of the three letters that fit.
 *
 * It is not a button itself: the whole day is (the chip, the header cell),
 * marked `group`, and the tag shows that control's hover, press and open
 * state. `bridge` is the space between two days' boxes, which a run has to
 * cross; above the next day's box (`z-[1]`), since those are positioned.
 */
export function DayEventChip({
  events,
  span = 1,
  bridge,
  anchorIso,
}: {
  events: MapEvent[];
  span?: number;
  bridge: string;
  anchorIso?: string;
}) {
  const { t } = useTranslation();
  const first = events[0];
  if (!first) return null;
  const n = events.length;
  const count = t(n < 5 ? 'mobile.calendar.eventCountFew' : 'mobile.calendar.eventCountMany', {
    n,
  });
  return (
    <span
      data-testid="day-event-chip"
      // Where the one-time bubble points (EventTapHint).
      data-event-hint-anchor={anchorIso}
      style={span > 1 ? { width: `calc(${span} * 100% + ${span - 1} * ${bridge})` } : undefined}
      // shrink-0: a run is wider than its day's box, which would squeeze it back.
      className="@container relative z-[1] flex h-6 w-full min-w-0 flex-shrink-0 items-center gap-1 overflow-hidden rounded-md border border-primary/40 bg-primary/10 px-1 transition-colors group-hover:bg-primary/15 group-active:bg-primary/20 group-aria-expanded:bg-primary/20"
    >
      <img src={eventEmojiSrc(first)} alt="" className="h-3.5 w-3.5 flex-shrink-0" />
      <span className="min-w-0 overflow-hidden whitespace-nowrap text-clip text-[11px] font-semibold leading-none text-base-content">
        {n === 1 ? (
          first.title
        ) : (
          // "4 akce" from 64px (an iPad, the extension); a phone's column
          // takes the number alone, never "4 akc".
          <>
            <span className="@[64px]:hidden">{n}</span>
            <span className="hidden @[64px]:inline">{count}</span>
          </>
        )}
      </span>
      {/* What the tag says in full, for a screen reader and speech input: the
          day's control is named by its own text and this (WCAG 2.5.3). */}
      <span className="sr-only">{t('mobile.calendar.eventsOnCount', { n })}</span>
    </span>
  );
}
