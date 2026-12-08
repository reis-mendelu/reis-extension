import { useMemo } from 'react';
import { useVisibleMapEvents } from './useVisibleMapEvents';
import { eventStartDays } from '../utils/dayEvents';

/**
 * The days ('YYYY-MM-DD') on which an event this student may see starts. The
 * calendars of both trees show such a weekend day in its week, so a Saturday
 * party has a column and an emoji (`weekDays`' `alsoShow`, the extension's
 * `visibleDayCount`). Which days to draw, never anything among the hours.
 */
export function useEventStartDays(): ReadonlySet<string> {
  const visible = useVisibleMapEvents();
  return useMemo(() => eventStartDays(visible), [visible]);
}
