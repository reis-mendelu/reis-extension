import { useAppStore } from '../../../../store/useAppStore';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useVisibleMapEvents } from '../../../../hooks/useVisibleMapEvents';
import { eventEmojiSrc } from '../../../../data/eventEmoji';
import { toIso, weekDays } from '../../../../utils/mobile/weekDays';
import { eventsOnDay, eventStartDays } from '../../../../utils/dayEvents';
import { WEEK_ROW_VARS } from './weekLayout';
import type { MapEvent } from '../../../../types/events';

/** Two pictures and then a count: a third emoji no longer fits a 42px column. */
const MAX_EMOJI = 2;

/**
 * Two emoji and a "+N" badge on them. 18px from a 46px column up (2 × 18 + the
 * padding), 14px between 38 and 46: two 14px emoji with their padding are 38px.
 * Below 38 (a week of six or seven on a 320pt phone) the row shows one picture
 * instead, see below. The badge hugs the pictures, not the cell: on an iPad a
 * column is 145px wide and a corner badge drifted away.
 */
function EmojiPair({ events }: { events: MapEvent[] }) {
  const more = events.length - MAX_EMOJI;
  return (
    <span className="relative flex items-center gap-0.5 px-1">
      {events.slice(0, MAX_EMOJI).map((e) => (
        <img
          key={e.id}
          src={eventEmojiSrc(e)}
          alt=""
          className="h-[14px] w-[14px] flex-shrink-0 @[46px]:h-[18px] @[46px]:w-[18px]"
        />
      ))}
      {/* A badge on the pictures, not a third thing beside them: two 18px
          emoji and "+3" are 52px, wider than a 42px column on a 320pt phone,
          and the brief forbids anything cut off. */}
      {more > 0 && (
        <span
          data-testid="week-event-more"
          className="absolute -top-2 right-0 rounded-full bg-primary px-1 text-[10px] font-bold leading-[14px] text-primary-content @[46px]:-right-1.5"
        >
          +{more}
        </span>
      )}
    </span>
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
  const { t } = useTranslation();
  const pushSheet = useAppStore((s) => s.pushSheet);
  const todayIso = toIso(useAppStore((s) => s.now));
  const visible = useVisibleMapEvents();
  if (visible.length === 0) return null;
  const days = weekDays(selectedIso, lessonDates, todayIso, eventStartDays(visible)).map(toIso);
  return (
    // DayChips' box model exactly — px-2, a w-8 slot for each arrow, gap-1 —
    // so each cell sits under its chip and over its column.
    <div data-testid="week-event-row" className="flex h-8 flex-shrink-0 items-center gap-1 px-2">
      <span aria-hidden className="w-8 flex-shrink-0" />
      <div className={`flex h-full flex-1 gap-[var(--wk-gap)] ${WEEK_ROW_VARS}`}>
        {days.map((iso) => {
          const events = eventsOnDay(visible, iso);
          const minWidth = columnMinWidths[iso];
          if (events.length === 0)
            return (
              <span key={iso} className="flex-1" style={minWidth ? { minWidth } : undefined} />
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
              className="@container flex h-full min-w-0 flex-1 items-center justify-center rounded-lg active:bg-base-content/10"
            >
              {/* Two pictures and a badge where the column is at least 38px
                  wide, one picture with the count under it where it is not
                  (Elijah 8. 12.: by the column's width, not the day count, so
                  a wide iPad week of seven keeps two). Both are rendered; the
                  cell's own width picks one (`@container`). */}
              <span data-testid="week-event-two" className="hidden @[38px]:flex">
                <EmojiPair events={events} />
              </span>
              <span
                data-testid="week-event-one"
                // The count UNDER the picture: a seventh of a 320pt phone is
                // 31px, and emoji and count side by side are 34.
                className="flex flex-col items-center gap-px @[38px]:hidden"
              >
                <img
                  src={eventEmojiSrc(events[0]!)}
                  alt=""
                  className="h-[14px] w-[14px] flex-shrink-0"
                />
                {events.length > 1 && (
                  <span className="rounded-full bg-primary px-1 text-[9px] font-bold leading-[12px] text-primary-content">
                    +{events.length - 1}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      <span aria-hidden className="w-8 flex-shrink-0" />
    </div>
  );
}
