import { useAppStore } from '../../../../store/useAppStore';
import { useTranslation } from '../../../../hooks/useTranslation';
import { useVisibleMapEvents } from '../../../../hooks/useVisibleMapEvents';
import { eventsOnDay } from '../../../../utils/dayEvents';
import type { MapEvent } from '../../../../types/events';

export interface WeekDayEvents {
  /** Each shown day's visible events, by ISO date. */
  byDay: ReadonlyMap<string, MapEvent[]>;
  /** The first day of the week with any; where the one-time bubble points. */
  first: string | null;
  /** A day with events opens them; a day without has no action at all. */
  openOf: (iso: string) => (() => void) | undefined;
  /** The control's name on a day with events: "úterý 8. 12., Akce tento den: 2". */
  labelOf: (iso: string) => string | undefined;
}

/**
 * Týden's society events (RE-006, RE-009): what each shown day holds, and
 * what a tap on that day does.
 *
 * The whole day is the control, its name, its date and its emoji (RE-009:
 * the emoji alone were too small to find, and a tap on the day switched to
 * Den, which Elijah's roommate took for all it did). One event opens its card
 * at once, more open the day's list (emoji, title, time, place), in a sheet
 * over the week, never the map. A day with none does nothing: no Den, no
 * press. Den and Týden are switched by the button at the bottom alone.
 */
export function useWeekDayEvents(days: readonly string[]): WeekDayEvents {
  const { t, language } = useTranslation();
  const visible = useVisibleMapEvents();
  const pushSheet = useAppStore((s) => s.pushSheet);
  const markHintSeen = useAppStore((s) => s.markEventTapHintSeen);
  const byDay = new Map(days.map((iso) => [iso, eventsOnDay(visible, iso)]));
  return {
    byDay,
    first: days.find((iso) => (byDay.get(iso)?.length ?? 0) > 0) ?? null,
    openOf: (iso) => {
      const events = byDay.get(iso) ?? [];
      const only = events.length === 1 ? events[0] : undefined;
      if (events.length === 0) return undefined;
      return () => {
        markHintSeen();
        pushSheet(
          only
            ? { kind: 'dayEvents', dayIso: iso, eventId: only.id }
            : { kind: 'dayEvents', dayIso: iso }
        );
      };
    },
    labelOf: (iso) => {
      const n = byDay.get(iso)?.length ?? 0;
      if (n === 0) return undefined;
      const day = new Date(`${iso}T00:00:00`).toLocaleDateString(
        language === 'en' ? 'en-US' : 'cs-CZ',
        { weekday: 'long', day: 'numeric', month: 'numeric' }
      );
      return `${day}, ${t('mobile.calendar.eventsOnCount', { n })}`;
    },
  };
}
