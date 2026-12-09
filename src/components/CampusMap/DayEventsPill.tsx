import { eventEmojiSrc } from '../../data/eventEmoji';
import { useTranslation } from '../../hooks/useTranslation';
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
          className="h-[14px] w-[14px] flex-shrink-0 @[72px]:h-[18px] @[72px]:w-[18px]"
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
 * The pill is a neutral translucent fill, `base-content/15`, never primary:
 * lime in the calendar means today. Translucent so it reads on the phone's
 * `base-200` page, the extension's `base-100` header and today's tinted
 * header cell in either theme. No outline and real padding: with a 1px
 * outline and 1px of padding around two pictures it looked squeezed
 * (Dominik, 9. 12., picked this one of four variants in the app). It is not a
 * button itself: the whole day is (the chip, the header cell), marked
 * `group`, and the pill shows that control's hover, press and open state.
 *
 * Which line a cell shows is its own width (`@container`), not the number of
 * days. Two pictures need 56px with the padding, so below that a day shows
 * one and the count (it was two from 44px in #849, at 1px of padding):
 *  - under 44px (a week of six or seven on a 320pt phone, 31px) one 14px
 *    picture and the count, 2px of padding, so "+2" fits;
 *  - 44-56px (320pt's five, 45px; 390pt's five, 55.6px) the same at 6px;
 *  - from 56px two pictures, 18px from 72px (an iPad, the extension).
 */
export function DayEventsPill({ events, anchorIso }: { events: MapEvent[]; anchorIso?: string }) {
  const { t } = useTranslation();
  return (
    <span className="@container flex w-full min-w-0 justify-center">
      <span
        data-testid="day-events-pill"
        // Where the one-time bubble points (EventTapHint).
        data-event-hint-anchor={anchorIso}
        className="flex h-5 items-center rounded-full bg-base-content/15 px-0.5 transition-colors group-hover:bg-base-content/20 group-active:bg-base-content/30 group-aria-expanded:bg-base-content/25 @[44px]:px-1.5 @[72px]:h-[22px]"
      >
        <span data-testid="day-events-two" className="hidden items-center gap-0.5 @[56px]:flex">
          <EmojiLine events={events} max={MAX_EMOJI} />
        </span>
        <span data-testid="day-events-one" className="flex items-center gap-0.5 @[56px]:hidden">
          <EmojiLine events={events} max={1} />
        </span>
        {/* What the pictures say, for a screen reader and for speech input:
            the day's control is named by its own visible text and this, so
            "Út 8" still names it (WCAG 2.5.3) and no two days share a name. */}
        <span className="sr-only">{t('mobile.calendar.eventsOnCount', { n: events.length })}</span>
      </span>
    </span>
  );
}
