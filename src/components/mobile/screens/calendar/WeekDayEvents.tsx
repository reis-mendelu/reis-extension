import { useTranslation } from '../../../../hooks/useTranslation';
import { getCzechHoliday } from '../../../../utils/holidays';
import { DayEventsPill } from '../../../CampusMap/DayEventsPill';
import { EventTapHint } from '../../../CampusMap/EventTapHint';
import { useEventTapHint } from '../../../CampusMap/useEventTapHint';
import type { WeekDayEvents } from './useWeekDayEvents';
import type { MapEvent } from '../../../../types/events';

/**
 * What a Týden chip shows under its name when the week has event rows: the
 * day's pill, or a holiday's word on a day with none (DayChips' `tight`: the
 * chips have no slot of their own then). A holiday that has events shows
 * them; its column stays washed red.
 *
 * One height on every day, events or not, so the grid never moves when the
 * student swipes to a week with none.
 */
export function WeekDaySlot({ iso, events }: { iso: string; events: MapEvent[] }) {
  const { t, language } = useTranslation();
  if (events.length > 0)
    return (
      // 22px, the pill's tallest (an iPad's column), on every day and in the
      // holiday slot below, so the grid never moves a week to the next.
      <span className="mt-1 flex h-[22px] w-full items-center">
        <DayEventsPill events={events} anchorIso={iso} />
      </span>
    );
  return (
    <span
      data-testid="week-event-holiday"
      // 9px and tight below 360pt: "holiday" at 10px is 35px, wider than a
      // seventh of a 320pt phone (31px). A flex box centres what is left over
      // both ways instead of to the right.
      className="mt-1 flex h-[22px] w-full justify-center whitespace-nowrap text-[10px] font-medium leading-[22px] text-[var(--tone-error)] max-[359px]:text-[9px] max-[359px]:tracking-tight"
    >
      {getCzechHoliday(new Date(`${iso}T00:00:00`), language === 'en' ? 'en' : 'cz')
        ? t('mobile.calendar.holidayShort')
        : null}
    </span>
  );
}

/** The one-time bubble under the week's first event day (EventTapHint). */
export function WeekEventHint({ week }: { week: WeekDayEvents }) {
  const { show, dismiss } = useEventTapHint(week.first, week.eventHintWaits);
  if (!show || !week.first) return null;
  return <EventTapHint anchorIso={week.first} pointer="tap" onDismiss={dismiss} />;
}
