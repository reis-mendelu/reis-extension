import { eventEmojiSrc } from '../../data/eventEmoji';
import { EventMoreCount } from './EventMoreCount';
import type { MapEvent } from '../../types/events';

/** Two pictures and then a count: a third does not fit a phone's column. */
const MAX_EMOJI = 2;

function EmojiLine({ events, max }: { events: MapEvent[]; max: number }) {
  return (
    <>
      {events.slice(0, max).map((e) => (
        <img
          key={e.id}
          src={eventEmojiSrc(e)}
          alt=""
          className="h-[14px] w-[14px] flex-shrink-0 @[56px]:h-[18px] @[56px]:w-[18px]"
        />
      ))}
      <EventMoreCount n={events.length - max} testId={`day-events-more-${max}`} />
    </>
  );
}

/**
 * A day's society events in a week header, on both trees (RE-006, RE-009):
 * the emoji, at most two and then "+N", on a pill that says "this is a
 * control". Bare emoji under a day's name read as decoration: Elijah's
 * roommate tapped the day and never found out what they did (RE-009).
 *
 * The pill is a neutral fill with a 1px inset outline in `base-content`,
 * never primary: lime in the calendar means today. Both translucent, so it
 * reads on the phone's `base-200` page, the extension's `base-100` header and
 * today's tinted header cell in either theme; the outline is what makes it
 * read as a control (Elijah's review of #853: the bare fill measured 1.2-1.35
 * against the page). At 50% the outline measures 3.3-4.9:1 against the page
 * on both trees and themes (WCAG 1.4.11's 3:1), today's tint included. It is not a button itself: the whole day is (the chip,
 * the header cell), marked `group`, and the pill shows that control's hover,
 * press and open state.
 *
 * Which line a cell shows is its own width (`@container`), not the number of
 * days, at #849's thresholds; the pill's padding is what makes them fit,
 * 1px a side below 56px, measured in the browser:
 *  - under 44px (a week of six or seven on a 320pt phone, 31px) one 14px
 *    picture and the rest as a count;
 *  - from 44px (320pt's five, 45px) two 14px pictures and the count;
 *  - from 56px (a 390pt phone's five, an iPad, the extension) 18px pictures.
 */
export function DayEventsPill({ events, anchorIso }: { events: MapEvent[]; anchorIso?: string }) {
  return (
    <span className="@container flex w-full min-w-0 justify-center">
      <span
        data-testid="day-events-pill"
        // Where the one-time bubble points (EventTapHint).
        data-event-hint-anchor={anchorIso}
        className="flex h-[18px] items-center rounded-full bg-base-content/10 px-px ring-1 ring-inset ring-base-content/50 transition-colors group-hover:bg-base-content/15 group-active:bg-base-content/25 group-active:ring-base-content/70 group-aria-expanded:bg-base-content/20 group-aria-expanded:ring-base-content/70 @[56px]:h-[22px] @[56px]:px-1 @[72px]:px-1.5"
      >
        <span
          data-testid="day-events-two"
          className="hidden items-center gap-px @[44px]:flex @[56px]:gap-0.5"
        >
          <EmojiLine events={events} max={MAX_EMOJI} />
        </span>
        <span
          data-testid="day-events-one"
          className="flex items-center gap-px @[44px]:hidden @[56px]:gap-0.5"
        >
          <EmojiLine events={events} max={1} />
        </span>
      </span>
    </span>
  );
}
