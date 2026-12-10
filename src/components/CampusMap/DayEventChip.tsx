import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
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
 * state. A run is measured to its last day (`endIso`); `bridge`, the space
 * between two days' boxes, is only its first guess. It sits above the next
 * day's box (`z-[1]`), since those are positioned, and lets taps through.
 */
export function DayEventChip({
  events,
  span = 1,
  endIso,
  bridge,
  anchorIso,
}: {
  events: MapEvent[];
  span?: number;
  /** The run's last day, whose box it ends under (`data-day-iso` in `data-week-row`). */
  endIso?: string;
  bridge: string;
  anchorIso?: string;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLSpanElement>(null);
  const width = useRunWidth(ref, span, endIso);
  const first = events[0];
  if (!first) return null;
  const n = events.length;
  const count = t(n < 5 ? 'mobile.calendar.eventCountFew' : 'mobile.calendar.eventCountMany', {
    n,
  });
  return (
    // The day's own box, which the size queries below measure: a run's tag
    // is wider than its first day.
    <span className="@container flex w-full min-w-0">
      <span
        ref={ref}
        data-testid="day-event-chip"
        // Where the one-time bubble points (EventTapHint).
        data-event-hint-anchor={anchorIso}
        style={
          span > 1
            ? { width: width ?? `calc(${span} * 100% + ${span - 1} * ${bridge})` }
            : undefined
        }
        // pointer-events-none: a tap on a run lands on the day under it, so
        // Thursday under a Wed–Fri trip opens Thursday, not Wednesday.
        // shrink-0: a run is wider than its day's box, which would squeeze it.
        className="pointer-events-none relative z-[1] flex h-6 w-full min-w-0 flex-shrink-0 items-center gap-0.5 overflow-hidden rounded-md border border-primary/40 bg-primary/10 px-0.5 transition-colors group-hover:bg-primary/15 group-active:bg-primary/20 group-aria-expanded:bg-primary/20 @[40px]:gap-1 @[40px]:px-1"
      >
        <img src={eventEmojiSrc(first)} alt="" className="h-3.5 w-3.5 flex-shrink-0" />
        {n === 1 ? (
          <span className="min-w-0 overflow-hidden whitespace-nowrap text-clip text-[11px] font-semibold leading-none text-base-content">
            {first.title}
          </span>
        ) : (
          // Never clipped: "4 akce" from 64px (an iPad, the extension), the
          // number alone in a phone's column, down to a seventh of 320pt.
          <span className="flex-shrink-0 whitespace-nowrap text-[11px] font-semibold leading-none text-base-content">
            <span className="@[64px]:hidden">{n}</span>
            <span className="hidden @[64px]:inline">{count}</span>
          </span>
        )}
        {/* What the tag says in full, for a screen reader and speech input: the
            day's control is named by its own text and this (WCAG 2.5.3). */}
        <span className="sr-only">{t('mobile.calendar.eventsOnCount', { n })}</span>
      </span>
    </span>
  );
}

/**
 * A run's width, measured: from its first day's box to its last day's right
 * edge. Columns are not always equal (a phone's day widens for two lessons at
 * once, weekLayout), so `span` times a day is only the first guess, kept where
 * nothing can be measured.
 */
function useRunWidth(
  ref: RefObject<HTMLSpanElement | null>,
  span: number,
  endIso: string | undefined
): number | null {
  const [width, setWidth] = useState<number | null>(null);
  useLayoutEffect(() => {
    const chip = ref.current;
    const box = chip?.parentElement;
    const row = chip?.closest('[data-week-row]');
    const end = endIso ? row?.querySelector(`[data-day-iso="${endIso}"]`) : null;
    if (span < 2 || !box || !row || !end) return;
    const measure = () => {
      const w = end.getBoundingClientRect().right - box.getBoundingClientRect().left;
      setWidth(w > 0 ? w : null);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, [ref, span, endIso]);
  return width;
}
