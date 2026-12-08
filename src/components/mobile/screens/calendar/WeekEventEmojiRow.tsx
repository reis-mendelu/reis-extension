import { useAppStore } from '../../../../store/useAppStore';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useVisibleMapEvents } from '../../../../hooks/useVisibleMapEvents';
import { eventEmojiSrc } from '../../../../data/eventEmoji';
import { getCzechHoliday } from '../../../../utils/holidays';
import { toIso, weekDays } from '../../../../utils/mobile/weekDays';
import { eventsOnDay, eventStartDays } from '../../../../utils/dayEvents';
import { WEEK_ROW_VARS } from './weekLayout';
import { EventMoreCount } from '../../../CampusMap/EventMoreCount';
import type { MapEvent } from '../../../../types/events';

/** Two pictures and then a count: a third emoji no longer fits a 44px column. */
const MAX_EMOJI = 2;

/**
 * The pictures and the "+N" on one line, the count after them in grey
 * (`EventMoreCount`), never a badge on them. Which line a cell shows is its
 * own width (`@container`), not the number of days:
 *  - under 44px (a week of six or seven on a 320pt phone): one 14px picture
 *    and the rest as a count, 14 + 2 + "+12" fits a 31px column;
 *  - 44px up: two pictures, 14px, 18px from 56px (a 390pt phone's five, an
 *    iPad), then the count: 2 x 18 + "+9" with the gaps is 52px.
 */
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
      <EventMoreCount n={events.length - max} testId={max === 1 ? undefined : 'week-event-more'} />
    </>
  );
}

export interface WeekEventEmojiRowProps {
  selectedIso: string;
  lessonDates: ReadonlySet<string>;
  /** The same min-widths the chips and the grid's columns get (weekColumnMinWidths). */
  columnMinWidths: Record<string, string>;
}

/**
 * Týden's society events (RE-006, mockup m6): under each day's chip, the
 * emoji of what is on that day, at most two and then "+N". A tap opens the
 * day's events in a sheet over the week, never the map.
 *
 * No text: a title does not fit a fifth of a phone. And not in the grid: the
 * hours never scroll, so an event among them would cover a lesson.
 *
 * The row is ONE height on every day and in every week, events or not, so the
 * grid under it never moves when the student swipes to a week with none. It is
 * left out only where there are no events at all to show (a school without
 * society content, or nothing on in the whole feed).
 *
 * Every emoji exists: `eventEmojiSrc` falls back to the category's, so the
 * brief's further fallbacks (the society logo, a dot) are never reached.
 */
export function WeekEventEmojiRow({
  selectedIso,
  lessonDates,
  columnMinWidths,
}: WeekEventEmojiRowProps) {
  const { t, language } = useTranslation();
  const pushSheet = useAppStore((s) => s.pushSheet);
  const todayIso = toIso(useAppStore((s) => s.now));
  const visible = useVisibleMapEvents();
  if (visible.length === 0) return null;
  const days = weekDays(selectedIso, lessonDates, todayIso, eventStartDays(visible)).map(toIso);
  return (
    // DayChips' box model exactly — px-2, a w-8 slot for each arrow, gap-1 —
    // so each cell sits under its chip and over its column. 18px, the larger
    // picture, and straight under the chips (DayChips' `tight`): the pictures
    // sit 4–6px under the day's name and the grid starts under them (Elijah
    // 8. 12.: the gap was 33px). One height in every week, events or not.
    <div
      data-testid="week-event-row"
      className="flex h-[18px] flex-shrink-0 items-start gap-1 px-2"
    >
      <span aria-hidden className="w-8 flex-shrink-0" />
      <div className={`flex h-full flex-1 gap-[var(--wk-gap)] ${WEEK_ROW_VARS}`}>
        {days.map((iso) => {
          const events = eventsOnDay(visible, iso);
          const minWidth = columnMinWidths[iso];
          if (events.length === 0)
            return (
              // A holiday's word moves here from the chip: with this row the
              // chips have no slot of their own (DayChips' `tight`). A holiday
              // that also has events shows them; its column stays washed red.
              <span
                key={iso}
                data-testid="week-event-holiday"
                // 9px and tight below 360pt: "holiday" at 10px is 35px, wider
                // than a seventh of a 320pt phone (31px). A flex box centres
                // whatever is left over both ways instead of to the right.
                className="flex flex-1 justify-center whitespace-nowrap text-[10px] font-medium leading-[14px] text-[var(--tone-error)] max-[359px]:text-[9px] max-[359px]:tracking-tight"
                style={minWidth ? { minWidth } : undefined}
              >
                {getCzechHoliday(new Date(`${iso}T00:00:00`), language === 'en' ? 'en' : 'cz')
                  ? t('mobile.calendar.holidayShort')
                  : null}
              </span>
            );
          return (
            <button
              key={iso}
              type="button"
              data-testid="week-event-day"
              data-day-iso={iso}
              onClick={() => pushSheet({ kind: 'dayEvents', dayIso: iso })}
              aria-label={t('mobile.calendar.eventsOnCount', { n: events.length })}
              style={minWidth ? { minWidth } : undefined}
              // The row is 18px; the tap reaches 6px further each way (the
              // chips' and the grid's empty edges), so the target is 30px.
              className="@container relative z-[1] flex h-full min-w-0 flex-1 items-start justify-center rounded-md before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] active:bg-base-content/10"
            >
              {/* Both lines are rendered; the cell's own width picks one
                  (Elijah 8. 12.: by the column's width, not the day count, so
                  a wide iPad week of seven keeps two). */}
              <span
                data-testid="week-event-two"
                className="hidden items-center gap-0.5 @[44px]:flex"
              >
                <EmojiLine events={events} max={MAX_EMOJI} />
              </span>
              <span
                data-testid="week-event-one"
                className="flex items-center gap-0.5 @[44px]:hidden"
              >
                <EmojiLine events={events} max={1} />
              </span>
            </button>
          );
        })}
      </div>
      <span aria-hidden className="w-8 flex-shrink-0" />
    </div>
  );
}
