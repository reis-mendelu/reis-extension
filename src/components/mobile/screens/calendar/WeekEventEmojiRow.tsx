import { useAppStore } from '../../../../store/useAppStore';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useVisibleMapEvents } from '../../../../hooks/useVisibleMapEvents';
import { eventEmojiSrc } from '../../../../data/eventEmoji';
import { toIso, weekDays } from '../../../../utils/mobile/weekDays';
import { eventsOnDay, eventStartDays } from '../../../../utils/dayEvents';
import { WEEK_ROW_VARS } from './weekLayout';

/**
 * Two pictures and then a count: a third emoji no longer fits a 42px column.
 * In a week of six or seven columns, one: two 14px emoji with their padding are
 * 38px and a seventh of a 320pt phone is about 31 (review of #846).
 */
const maxEmoji = (columns: number) => (columns > 5 ? 1 : 2);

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
          const shown = maxEmoji(days.length);
          const more = events.length - shown;
          return (
            <button
              key={iso}
              type="button"
              data-testid="week-event-day"
              data-day-iso={iso}
              onClick={() => pushSheet({ kind: 'dayEvents', dayIso: iso })}
              aria-label={t('mobile.calendar.eventsOnCount', { n: events.length })}
              style={minWidth ? { minWidth } : undefined}
              className="flex h-full min-w-0 flex-1 items-center justify-center gap-0.5 rounded-lg active:bg-base-content/10"
            >
              {/* The badge hugs the pictures, not the cell: on an iPad a
                  column is 145px wide and a corner badge drifted away. */}
              <span className={`flex items-center gap-0.5 ${shown === 1 ? '' : 'relative px-1'}`}>
                {events.slice(0, shown).map((e) => (
                  <img
                    key={e.id}
                    src={eventEmojiSrc(e)}
                    alt=""
                    className="h-[18px] w-[18px] flex-shrink-0 max-[359px]:h-[14px] max-[359px]:w-[14px]"
                  />
                ))}
                {/* A badge on the pictures, not a third thing beside them: two
                    18px emoji and "+3" are 52px, wider than a 42px column on a
                    320pt phone, and the brief forbids anything cut off. */}
                {more > 0 && (
                  <span
                    data-testid="week-event-more"
                    className={`rounded-full bg-primary px-1 text-[10px] font-bold leading-[14px] text-primary-content ${
                      // One picture: the count beside it, a badge would cover
                      // it (14px emoji, 18px badge). Two: a badge, there is no
                      // room beside them in a 42px column.
                      shown === 1 ? '' : 'absolute -right-1.5 -top-2 max-[359px]:right-0'
                    }`}
                  >
                    +{more}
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
