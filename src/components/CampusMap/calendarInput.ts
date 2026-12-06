import { validateExternalUrl } from '../../mobile/openExternal';
import type { CalendarEventInput } from '../../utils/calendarExport';
import type { MapEvent } from '../../types/events';

/** What goes into the entry: title, place, and in the notes who runs it and its link. */
export function calendarInput(event: MapEvent, hostedBy: string): CalendarEventInput {
  const place = event.venueKind === 'tba' ? null : event.location?.trim() || null;
  const link = event.url && validateExternalUrl(event.url) ? event.url : null;
  const notes = [hostedBy, event.description?.trim(), link].filter(Boolean).join('\n\n');
  return {
    title: event.title,
    date: event.date,
    endDate: event.endDate,
    time: event.time,
    location: place,
    notes,
  };
}
