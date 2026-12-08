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
          className="h-3 w-3 flex-shrink-0 @[36px]:h-[14px] @[36px]:w-[14px] @[64px]:h-[18px] @[64px]:w-[18px]"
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
 * The pill is `base-content/10`, the neutral round chip's fill (the map's
 * Akce button), never primary: lime in the calendar means today. Translucent
 * on purpose: it sits on the phone's `base-200` page, the extension's
 * `base-100` header and today's tinted header cell, and `base-300` all but
 * vanished on that tint in the light theme. It is not a button itself:
 * the whole day is (the chip, the header cell), marked `group`, and the pill
 * shows that control's hover, press and open state.
 *
 * Which line a cell shows is its own width (`@container`), not the number of
 * days. The pill's own padding is in every width, measured in the browser:
 *  - under 50px (320pt: a week of five is 45px, of seven 31px) one picture and
 *    the rest as a count; under 36px the picture is 12px, so "+2" and the
 *    padding fit a 31px column without spilling;
 *  - from 50px (a 390pt phone's five, 56px) two 14px pictures and the count;
 *  - from 64px (an iPad, every extension column) two 18px pictures.
 */
export function DayEventsPill({ events, anchorIso }: { events: MapEvent[]; anchorIso?: string }) {
  return (
    <span className="@container flex w-full min-w-0 justify-center">
      <span
        data-testid="day-events-pill"
        // Where the one-time bubble points (EventTapHint).
        data-event-hint-anchor={anchorIso}
        className="flex h-[18px] items-center rounded-full bg-base-content/10 px-0.5 transition-colors group-hover:bg-base-content/15 group-active:bg-base-content/25 group-aria-expanded:bg-base-content/20 @[36px]:px-1 @[64px]:h-[22px] @[64px]:px-1.5"
      >
        <span data-testid="day-events-two" className="hidden items-center gap-0.5 @[50px]:flex">
          <EmojiLine events={events} max={MAX_EMOJI} />
        </span>
        <span data-testid="day-events-one" className="flex items-center gap-0.5 @[50px]:hidden">
          <EmojiLine events={events} max={1} />
        </span>
      </span>
    </span>
  );
}
