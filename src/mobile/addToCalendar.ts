import { openExternal } from './openExternal';
import { logError } from '../utils/reportError';
import {
  calendarRange,
  googleCalendarUrl,
  toLocalMs,
  type CalendarEventInput,
} from '../utils/calendarExport';

/** The editor's Cancel: the student chose not to save, nothing went wrong. */
const CANCELLED = 'OS-PLUG-CLDR-0006';

/**
 * "Do kalendáře" on a phone or iPad: the system's own new-event editor,
 * prefilled (@capacitor/calendar, createEventInteractively). The student sees
 * the entry and saves or cancels it there; reIS never writes the calendar on
 * its own and never reads it. iOS 17+ needs no permission for this editor;
 * Android and older iOS ask for write access first (see privacy/disclosures.ts).
 *
 * Imported lazily, so the plugin is only loaded on the device that taps it.
 * Anything but a cancel falls back to the Google link the extension uses, so
 * the tap is never a dead end.
 */
export async function addToNativeCalendar(e: CalendarEventInput): Promise<void> {
  const r = calendarRange(e);
  try {
    const { Calendar } = await import('@capacitor/calendar');
    await Calendar.createEventInteractively({
      title: e.title,
      location: e.location ?? undefined,
      notes: e.notes || undefined,
      startDate: toLocalMs(r.start),
      endDate: toLocalMs(r.end),
      isAllDay: r.allDay,
    });
  } catch (err) {
    if ((err as { code?: string } | null)?.code === CANCELLED) return;
    logError('addToCalendar.native', err);
    await openExternal(googleCalendarUrl(e)).catch((x) => logError('addToCalendar.fallback', x));
  }
}
