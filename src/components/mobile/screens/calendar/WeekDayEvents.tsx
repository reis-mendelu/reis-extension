import { useTranslation } from '../../../../hooks/useTranslation';
import { getCzechHoliday } from '../../../../utils/holidays';
import { DayEventChip } from '../../../CampusMap/DayEventChip';
import { EventTapHint } from '../../../CampusMap/EventTapHint';
import { useEventTapHint } from '../../../CampusMap/useEventTapHint';
import type { WeekDayEvents } from './useWeekDayEvents';
import type { WeekChipSlot } from '../../../../utils/weekEventChips';

/**
 * What a Týden chip shows under its name when the week has events: the day's
 * tag (DayEventChip), nothing under a tag that runs on from an earlier day,
 * or a holiday's word on a day with none (DayChips' `tight`: the chips have no
 * slot of their own then). A holiday that has events shows them; its column
 * stays washed red.
 *
 * One height on every day of the week, so the hours line up under the row.
 */
export function WeekDaySlot({ iso, slot }: { iso: string; slot: WeekChipSlot }) {
  const { t, language } = useTranslation();
  if (slot.kind === 'chip')
    return (
      <span className="mt-0.5 flex h-6 w-full items-center">
        <DayEventChip
          events={slot.events}
          span={slot.span}
          endIso={slot.endIso}
          bridge="var(--wk-gap)"
          anchorIso={iso}
        />
      </span>
    );
  if (slot.kind === 'covered')
    return (
      // Under a run from an earlier day: the tag is that day's, the count for
      // a screen reader this day's own (one event: the run's). Still this
      // day's hint anchor: Den's bubble points at the selected day, which can
      // be one under a run (CodeRabbit on #879).
      <span data-event-hint-anchor={iso} className="mt-0.5 block h-6 w-full">
        <span className="sr-only">{t('mobile.calendar.eventsOnCount', { n: 1 })}</span>
      </span>
    );
  return (
    <span
      data-testid="week-event-holiday"
      // 9px and tight below 360pt: "holiday" at 10px is 35px, wider than a
      // seventh of a 320pt phone (31px). A flex box centres what is left over
      // both ways instead of to the right.
      className="mt-0.5 flex h-6 w-full justify-center whitespace-nowrap text-[10px] font-medium leading-6 text-[var(--tone-error)] max-[359px]:text-[9px] max-[359px]:tracking-tight"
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
