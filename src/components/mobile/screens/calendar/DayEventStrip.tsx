import { useAppStore } from '../../../../store/useAppStore';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useVisibleMapEvents } from '../../../../hooks/useVisibleMapEvents';
import { eventEmojiSrc } from '../../../../data/eventEmoji';
import { eventsOnDay, timeOnDay } from '../../../../utils/dayEvents';
import { clock } from '../../../CampusMap/eventWhen';

/**
 * Den's society-event strip (RE-006, mockup m5): one line above the agenda on
 * a day something the student may see is on — the first event's emoji, title
 * and "od 10:00", then "+N" when there are more. The title opens that event's
 * card, +N the day's list, both in a sheet over the calendar.
 *
 * Not a block in the timetable, on purpose (spec 2026-10-08, as amended): it
 * sits above the hours, never among them, so it cannot cover a lesson or read
 * as one. Nothing is written: the strip is the map feed, read again each time.
 */
export function DayEventStrip({ dayIso }: { dayIso: string }) {
  const { t } = useTranslation();
  const pushSheet = useAppStore((s) => s.pushSheet);
  // Opening a day's events here teaches what Týden's bubble would (RE-009).
  const markHintSeen = useAppStore((s) => s.markHintSeen);
  const events = eventsOnDay(useVisibleMapEvents(), dayIso);
  const first = events[0];
  if (!first) return null;
  const time = timeOnDay(first, dayIso);
  const more = events.length - 1;
  return (
    <div
      data-testid="day-event-strip"
      className="mx-4 mb-2 flex flex-shrink-0 items-center rounded-xl border border-primary/40 bg-primary/10"
    >
      <button
        type="button"
        onClick={() => {
          markHintSeen('event_tap');
          pushSheet({ kind: 'dayEvents', dayIso, eventId: first.id });
        }}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left"
      >
        <img src={eventEmojiSrc(first)} alt="" className="h-5 w-5 flex-shrink-0" />
        {/* The title gives way, never the time: "Svařák na podporu centra
            Tereza · o…" at 390px hid when it starts. */}
        <span className="flex min-w-0 items-baseline gap-1 text-sm">
          <span className="min-w-0 truncate font-semibold text-base-content">{first.title}</span>
          {time && (
            <span className="flex-shrink-0 whitespace-nowrap font-medium text-base-content/70">
              {'· '}
              {t('map.fromTime', { time: clock(time) })}
            </span>
          )}
        </span>
      </button>
      {more > 0 && (
        <button
          type="button"
          data-testid="day-event-strip-more"
          onClick={() => {
            markHintSeen('event_tap');
            pushSheet({ kind: 'dayEvents', dayIso });
          }}
          aria-label={t('mobile.calendar.moreEvents', { n: more })}
          className="flex min-h-11 flex-shrink-0 items-center px-3 text-sm font-bold text-[var(--tone-primary)]"
        >
          +{more}
        </button>
      )}
    </div>
  );
}
